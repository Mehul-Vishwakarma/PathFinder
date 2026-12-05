import { Router, Request, Response } from "express";

import { isContactConfigured, isProduction } from "../config";
import { sendContactEmail } from "../mailer";

export const contactRouter = Router();

/** Sliding window for the per-IP rate limit. */
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();
const MAX_TRACKED_IPS = 5_000;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((at) => now - at < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  // Keep the map bounded on a long-lived process.
  if (hits.size > MAX_TRACKED_IPS) {
    for (const [key, times] of hits) {
      if (now - times[times.length - 1] >= WINDOW_MS) hits.delete(key);
    }
  }
  return false;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

const RECEIVED = "Thanks - your message has been received. I usually reply within one business day.";

contactRouter.post("/", async (req: Request, res: Response) => {
  // Hidden honeypot field: bots fill it, humans never see it.
  if (clean(req.body?.website, 200)) {
    res.json({ message: RECEIVED, delivered: true });
    return;
  }

  if (isRateLimited(req.ip ?? "unknown")) {
    res.status(429).json({ detail: "Too many messages from this address. Please try again in a few minutes." });
    return;
  }

  const name = clean(req.body?.name, 120);
  const email = clean(req.body?.email, 200).toLowerCase();
  const company = clean(req.body?.company, 160);
  const role = clean(req.body?.role, 160);
  const message = clean(req.body?.message, 5000);

  if (!name || !email || !message) {
    res.status(400).json({ detail: "Name, email, and message are required." });
    return;
  }

  if (!EMAIL_PATTERN.test(email)) {
    res.status(400).json({ detail: "Please enter a valid email address." });
    return;
  }

  if (message.length < 20) {
    res.status(400).json({ detail: "Please add a little more detail (at least 20 characters)." });
    return;
  }

  const payload = {
    name,
    email,
    company: company || undefined,
    role: role || undefined,
    message,
  };

  if (!isContactConfigured()) {
    if (isProduction()) {
      res.status(503).json({
        detail: "The contact form is not configured yet. Please email mehulvinodv@gmail.com directly.",
      });
      return;
    }

    // Development: no SMTP, so accept the message and echo it to the console
    // so the flow is testable locally. Never exposed in production.
    console.info("[contact] SMTP not configured - message accepted in dev:", payload);
    res.json({ message: RECEIVED, delivered: false });
    return;
  }

  try {
    const delivered = await sendContactEmail(payload);
    res.json({ message: RECEIVED, delivered });
  } catch (err) {
    console.error("[contact] Failed to send contact email:", err);
    res.status(502).json({
      detail: "Could not send your message right now. Please email mehulvinodv@gmail.com directly.",
    });
  }
});
