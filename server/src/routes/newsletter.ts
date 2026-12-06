import { randomUUID } from "node:crypto";
import { Router } from "express";
import { asyncHandler } from "../lib/http.js";
import { store } from "../lib/store.js";
import { newsletterSchema } from "../lib/validation.js";
import { newsletterLimiter } from "../middleware/rateLimit.js";

export const newsletterRouter = Router();

newsletterRouter.post(
  "/newsletter",
  newsletterLimiter,
  asyncHandler((req, res) => {
    const { email } = newsletterSchema.parse(req.body);
    const normalized = email.toLowerCase();

    if (store.findSubscriberByEmail(normalized)) {
      res.status(200).json({ subscribed: true, alreadyRegistered: true });
      return;
    }

    store.addSubscriber({
      id: randomUUID(),
      email: normalized,
      createdAt: new Date().toISOString(),
    });

    res.status(201).json({ subscribed: true, alreadyRegistered: false });
  }),
);
