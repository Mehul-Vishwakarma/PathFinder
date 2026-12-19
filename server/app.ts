import express, { Express } from "express";
import cors from "cors";

import { authRouter } from "./routes/auth";
import { demoRouter } from "./routes/demo";
import { profileRouter } from "./routes/profile";
import { pathRouter } from "./routes/path";
import { progressRouter } from "./routes/progress";
import { assessmentRouter } from "./routes/assessment";
import { adaptationRouter } from "./routes/adaptation";
import { aiRouter } from "./routes/ai";
import { contactRouter } from "./routes/contact";
import { getCorsOrigins, isProduction } from "./config";
/**
 * Builds the Express app with every API route mounted.
 *
 * This is the single source of truth for the API surface - the Vite dev
 * middleware plugin and the production server both use it, so the two can
 * never drift apart.
 */
export function createApiApp(): Express {
  const app = express();

  // Behind a managed proxy (Render, Fly, nginx) req.ip is the proxy address
  // unless Express trusts the forwarded hop. Without this every visitor shares
  // one bucket and the per-IP rate limits trip for everyone at once.
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? (isProduction() ? 1 : 0));
  if (hops > 0) app.set("trust proxy", hops);

  const allowedOrigins = getCorsOrigins();
  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: true,
    })
  );
  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "healthy" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/demo", demoRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/path", pathRouter);
  app.use("/api/progress", progressRouter);
  app.use("/api/assessment", assessmentRouter);
  app.use("/api/adaptation", adaptationRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/contact", contactRouter);

  // Unknown API routes must not fall through to the SPA fallback.
  app.use("/api", (_req, res) => {
    res.status(404).json({ detail: "API endpoint not found" });
  });

  if (allowedOrigins.length === 0 && isProduction()) {
    console.warn(
      "[config] CORS_ORIGINS is not set - all origins are allowed. " +
        "Set it to your deployed frontend origin in production."
    );
  }

  return app;
}
