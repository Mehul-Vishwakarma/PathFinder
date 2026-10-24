import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import express from "express";
import cors from "cors";

import { authRouter } from "./server/routes/auth";
import { demoRouter } from "./server/routes/demo";
import { profileRouter } from "./server/routes/profile";
import { pathRouter } from "./server/routes/path";
import { progressRouter } from "./server/routes/progress";
import { assessmentRouter } from "./server/routes/assessment";
import { adaptationRouter } from "./server/routes/adaptation";
import { aiRouter } from "./server/routes/ai";

function expressApiPlugin(): Plugin {
  return {
    name: "express-api-backend",
    configureServer(server) {
      const app = express();
      app.use(cors());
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

      server.middlewares.use(app);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), expressApiPlugin()],
  server: {
    port: 3000,
    host: "0.0.0.0",
    strictPort: true,
  },
});
