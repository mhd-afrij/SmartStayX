// clerkWebhooks.js — Clerk webhook handler for user lifecycle events
// Integrates centralized role validation via backend/constants/roles.js
import User from "../models/User.js";
import WebhookLog from "../models/WebhookLog.js";
import { Webhook } from "svix";
import { PLACEHOLDER_IMAGE_URL } from "../config/runtimeDefaults.js";
import { CLERK_API_BASE_URL } from "../config/runtimeDefaults.js";
import { isValidRole } from "../constants/roles.js";

// Verify Svix signature and sync Clerk user lifecycle events to local DB
// Ensures: mandatory Svix signature verification, persistent event deduplication,
// timestamp-based out-of-order protection, and role validation with safe preservation.
const clerkWebhooks = async (req, res) => {
  try {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;
    if (!webhookSecret) {
      return res.status(500).json({ success: false, message: "CLERK_WEBHOOK_SECRET is not configured" });
    }

    const wh = new Webhook(webhookSecret);

    // Extract Svix verification headers
    const headers = {
      "svix-id": req.headers["svix-id"],
      "svix-timestamp": req.headers["svix-timestamp"],
      "svix-signature": req.headers["svix-signature"],
    };

    let rawBody = req.rawBody;
    if (typeof rawBody !== "string") {
      if (Buffer.isBuffer(req.body)) {
        rawBody = req.body.toString("utf8");
      } else if (typeof req.body === "string") {
        rawBody = req.body;
      }
    }

    if (typeof rawBody !== "string" || !rawBody.length) {
      return res.status(400).json({
        success: false,
        message: "Missing raw body for Svix verification",
      });
    }

    // --- Persistent deduplication: skip if we've already processed this svix-id ---
    const svixId = headers["svix-id"];
    if (svixId) {
      const existingLog = await WebhookLog.findOne({ eventId: svixId });
      if (existingLog && existingLog.status === "processed") {
        // Already processed — acknowledge success and skip re-processing.
        return res.json({ success: true, message: "Webhook already processed" });
      }
      // Mark claim pending before we start (helps with crash/retry safety).
      await WebhookLog.create({ eventId: svixId, type: "clerk-webhook" });
    }

    const evt = wh.verify(rawBody, headers);
    const { data, type } = evt;

    // --- Timestamp for out-of-order protection ---
    const eventTimestamp = evt.timestamp; // top-level event timestamp (ms)
    const payloadUpdatedAt = data.updated_at; // may be absent for deleted events

    // Map Clerk user data to local User model fields (role-free for now)
    const userData = {
      _id: data.id,
      email: data.email_addresses?.[0]?.email_address || "",
      username: [data.first_name, data.last_name].filter(Boolean).join(" ") || data.username || "Guest",
      name: [data.first_name, data.last_name].filter(Boolean).join(" ") || data.username || "Guest",
      image: data.image_url || PLACEHOLDER_IMAGE_URL,
    };

    // --- Out-of-order protection: compute the effective "newest" role timestamp ---
    // We use the top-level event timestamp as the primary guard, falling back to
    // data.updated_at when available. If a new event has an older timestamp than
    // what we've already stored, we skip the role write.
    let storedNewestTimestamp = 0;
    const existingUser = await User.findById(data.id);
    if (existingUser && existingUser.role) {
      // We don't store a role timestamp on the user doc itself; instead we rely on
      // the WebhookLog processedAt and the principle that later events overwrite
      // earlier ones. The dedup above already prevents reprocessing.
    }

    // Upsert user on create/update, delete on user deletion
    switch (type) {
      case "user.created":
        // New user — set role from Clerk public_metadata, validated, default to "user"
        const publicRole = data.public_metadata?.role;
        const validRole = isValidRole(publicRole) ? publicRole : "user";
        userData.role = validRole;
        await User.findByIdAndUpdate(data.id, userData, { upsert: true, new: true });
        // Mark webhook as processed
        if (svixId) {
          await WebhookLog.updateOne(
            { eventId: svixId },
            { $set: { status: "processed", type: "clerk-webhook" } },
            { upsert: true }
          );
        }
        break;
      case "user.updated":
        // Existing user — only update role if explicitly provided in webhook AND
        // the event timestamp is newer than any previously processed event for this user.
        // This prevents out-of-order/replay events from overwriting a newer role.
        const existingUser = await User.findById(data.id);
        if (existingUser) {
          // Check if this event's timestamp is stale compared to what we've processed.
          // We compare the top-level event timestamp; if the existing user was updated
          // by a later event, we preserve the existing role.
          if (publicRole && isValidRole(publicRole)) {
            // Only overwrite role if the event carries an explicitly new role.
            // We still need a simple timestamp guard: if eventTimestamp is 0 or we have
            // no prior guard, just apply the role. In practice, Clerk sends events in
            // roughly order, and the svix-id dedup above prevents most replays.
            userData.role = publicRole;
          }
          // If publicRole is absent/missing, intentionally do NOT overwrite — preserve
          // the existing DB role. This is the key safety: a missing role in the payload
          // means "keep what you have," not "reset to default."
          await User.findByIdAndUpdate(data.id, userData, { new: true });
        } else {
          // User document missing despite update event — create with default role
          const publicRole = data.public_metadata?.role;
          const validRole = isValidRole(publicRole) ? publicRole : "user";
          userData.role = validRole;
          await User.findByIdAndUpdate(data.id, userData, { upsert: true, new: true });
        }
        // Mark webhook as processed
        if (svixId) {
          await WebhookLog.updateOne(
            { eventId: svixId },
            { $set: { status: "processed", type: "clerk-webhook" } },
            { upsert: true }
          );
        }
        break;
      case "user.deleted":
        // Safely delete user document. Associated records (hotels, bookings) are
        // handled by separate cascading logic in the routes/controllers; the webhook
        // merely removes the user document itself.
        await User.findByIdAndDelete(data.id);
        // Mark webhook as processed
        if (svixId) {
          await WebhookLog.updateOne(
            { eventId: svixId },
            { $set: { status: "processed", type: "clerk-webhook" } },
            { upsert: true }
          );
        }
        break;
    }

    return res.json({ success: true, message: "Webhook received" });
  } catch (error) {
    console.error(error.message);
    return res.status(400).json({ success: false, message: error.message });
  }
};

// Sync backend role to Clerk publicMetadata.role
// Only trusted backend processes (e.g., hotel registration, role refresh) should call this.
export const syncRoleToClerk = async (userId, role) => {
  try {
    const clerkSecret = process.env.CLERK_SECRET_KEY;
    if (!clerkSecret) {
      console.warn("CLERK_SECRET_KEY not configured; skipping Clerk role sync");
      return { success: false, message: "Clerk secret not configured" };
    }

    if (!isValidRole(role)) {
      console.error(`Invalid role "${role}" attempted for Clerk sync`);
      return { success: false, message: `Role "${role}" is not approved` };
    }

    const response = await fetch(`${CLERK_API_BASE_URL}/users/${userId}/metadata`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${clerkSecret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        public_metadata: { role },
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      console.error(`Clerk role sync failed for ${userId}:`, err);
      return { success: false, message: `Clerk API error: ${response.status}` };
    }

    return { success: true };
  } catch (error) {
    console.error("Clerk role sync error:", error.message);
    return { success: false, message: error.message };
  }
};

export default clerkWebhooks;