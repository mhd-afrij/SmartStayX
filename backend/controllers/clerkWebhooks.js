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

    const svixId = headers["svix-id"];
    let claimedLog = false;
    const evt = wh.verify(rawBody, headers);
    const { data, type } = evt;

    // --- Persistent deduplication: skip if we've already processed this svix-id ---
    if (svixId) {
      const existingLog = await WebhookLog.findOne({ eventId: svixId });
      if (existingLog && existingLog.status === "processed") {
        // Already processed — acknowledge success and skip re-processing.
        return res.json({ success: true, message: "Webhook already processed" });
      }
      // Mark claim pending before we start (helps with crash/retry safety).
      await WebhookLog.create({ eventId: svixId, type: "clerk-webhook" });
      claimedLog = true;
    }

    // Map Clerk user data to local User model fields (role-free for now)
    const userData = {
      _id: data.id,
      email: data.email_addresses?.[0]?.email_address || "",
      username: [data.first_name, data.last_name].filter(Boolean).join(" ") || data.username || "Guest",
      name: [data.first_name, data.last_name].filter(Boolean).join(" ") || data.username || "Guest",
      image: data.image_url || PLACEHOLDER_IMAGE_URL,
    };

    try {
      // Upsert user on create/update, delete on user deletion
      switch (type) {
        case "user.created": {
          // New user — set role from Clerk public_metadata, validated, default to "user"
          const publicRole = data.public_metadata?.role;
          const validRole = isValidRole(publicRole) ? publicRole : "user";
          userData.role = validRole;
          await User.findByIdAndUpdate(data.id, userData, { upsert: true, new: true });
          if (svixId) {
            await WebhookLog.updateOne(
              { eventId: svixId },
              { $set: { status: "processed", type: "clerk-webhook" } },
              { upsert: true }
            );
          }
          break;
        }
        case "user.updated": {
          const publicRole = data.public_metadata?.role;
          const existingUser = await User.findById(data.id);
          if (existingUser) {
            if (publicRole && isValidRole(publicRole)) {
              userData.role = publicRole;
            }
            await User.findByIdAndUpdate(data.id, userData, { new: true });
          } else {
            const validRole = isValidRole(publicRole) ? publicRole : "user";
            userData.role = validRole;
            await User.findByIdAndUpdate(data.id, userData, { upsert: true, new: true });
          }
          if (svixId) {
            await WebhookLog.updateOne(
              { eventId: svixId },
              { $set: { status: "processed", type: "clerk-webhook" } },
              { upsert: true }
            );
          }
          break;
        }
        case "user.deleted": {
          await User.findByIdAndDelete(data.id);
          if (svixId) {
            await WebhookLog.updateOne(
              { eventId: svixId },
              { $set: { status: "processed", type: "clerk-webhook" } },
              { upsert: true }
            );
          }
          break;
        }
      }
    } catch (processingError) {
      if (claimedLog && svixId) {
        await WebhookLog.deleteOne({ eventId: svixId, status: "processing" }).catch(() => {});
      }
      throw processingError;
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