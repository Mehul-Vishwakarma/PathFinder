import express, { Express, Request, Response } from "express";
import cors from "cors";

import { authRouter } from "./routes/auth";
import { profileRouter } from "./routes/profile";
import { pathRouter } from "./routes/path";
import { progressRouter } from "./routes/progress";
import { assessmentRouter } from "./routes/assessment";
import { adaptationRouter } from "./routes/adaptation";
import { aiRouter } from "./routes/ai";

export function createApiApp(): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "healthy" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/path", pathRouter);
  app.use("/api/progress", progressRouter);
  app.use("/api/assessment", assessmentRouter);
  app.use("/api/adaptation", adaptationRouter);
  app.use("/api/ai", aiRouter);

  return app;
}
