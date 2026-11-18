// clerkWebhooks.js — Clerk webhook handler for user lifecycle events
import User from "../models/User.js";
import { Webhook } from "svix";
import { PLACEHOLDER_IMAGE_URL } from "../configs/runtimeDefaults.js";

// Verify Svix signature and sync Clerk user lifecycle events to local DB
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

    const evt = wh.verify(rawBody, headers);
    const { data, type } = evt;

    // Map Clerk user data to local User model fields
    const userData = {
      _id: data.id,
      email: data.email_addresses?.[0]?.email_address || "",
      username: [data.first_name, data.last_name].filter(Boolean).join(" ") || data.username || "Guest",
      name: [data.first_name, data.last_name].filter(Boolean).join(" ") || data.username || "Guest",
      image: data.image_url || PLACEHOLDER_IMAGE_URL,
    };

    // Upsert user on create/update, delete on user deletion
    switch (type) {
      case "user.created":
      case "user.updated":
        await User.findByIdAndUpdate(data.id, userData, { upsert: true, new: true });
        break;
      case "user.deleted":
        await User.findByIdAndDelete(data.id);
        break;
    }

    return res.json({ success: true, message: "Webhook received" });
  } catch (error) {
    console.error(error.message);
    return res.status(400).json({ success: false, message: error.message });
  }
};

export default clerkWebhooks;
