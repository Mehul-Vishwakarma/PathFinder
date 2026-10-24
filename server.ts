import express, { Request, Response } from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

import { authRouter } from "./server/routes/auth";
import { demoRouter } from "./server/routes/demo";
import { profileRouter } from "./server/routes/profile";
import { pathRouter } from "./server/routes/path";
import { progressRouter } from "./server/routes/progress";
import { assessmentRouter } from "./server/routes/assessment";
import { adaptationRouter } from "./server/routes/adaptation";
import { aiRouter } from "./server/routes/ai";

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = "0.0.0.0";

  app.use(cors());
  app.use(express.json());

  // Health endpoint
  app.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "healthy" });
  });

  // API Routes
  app.use("/api/auth", authRouter);
  app.use("/api/demo", demoRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/path", pathRouter);
  app.use("/api/progress", progressRouter);
  app.use("/api/assessment", assessmentRouter);
  app.use("/api/adaptation", adaptationRouter);
  app.use("/api/ai", aiRouter);

  // Serve Frontend
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });
    app.use(vite.middlewares);

    app.use("*", async (req: Request, res: Response, next) => {
      const url = req.originalUrl;
      if (url.startsWith("/api") || url === "/health") {
        return next();
      }
      try {
        const indexPath = path.resolve(process.cwd(), "index.html");
        if (!fs.existsSync(indexPath)) {
          return res.status(404).send("index.html not found");
        }
        let template = fs.readFileSync(indexPath, "utf-8");
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).send(template);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`SkillForge AI application running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start SkillForge AI server:", err);
  process.exit(1);
});
