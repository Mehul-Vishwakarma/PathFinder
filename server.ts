import path from "path";
import fs from "fs";
import express from "express";

import { createApiApp } from "./server/app";
import { assertRuntimeConfig } from "./server/config";

// This file is the production entry point, so it always runs in production
// mode. Configuration reads are lazy, so setting it here is safe.
process.env.NODE_ENV = "production";

/**
 * Production server.
 *
 * Serves the built SPA from `dist/` and the API from the same origin on a
 * single port. Development runs through `npm run dev` (Vite + the same
 * Express API mounted as middleware), so this file has exactly one job.
 */
async function startServer() {
  assertRuntimeConfig();

  const app = createApiApp();
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = "127.0.0.1";

  const distDir = path.join(process.cwd(), "dist");
  const indexHtml = path.join(distDir, "index.html");

  if (!fs.existsSync(indexHtml)) {
    console.error(
      `Missing build output at ${indexHtml}. Run "npm run build" before "npm start".`
    );
    process.exit(1);
  }

  // Hashed asset filenames are safe to cache aggressively; index.html is not.
  app.use(
    express.static(distDir, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.endsWith("index.html")) {
          res.setHeader("Cache-Control", "no-cache");
        } else if (/\.[0-9a-f]{8,}\.(js|css|woff2?|png|jpe?g|svg|webp)$/i.test(filePath)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    })
  );

  // SPA fallback - client-side routes resolve to index.html.
  app.get("*", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexHtml);
  });

  app.listen(PORT, HOST, () => {
    console.log(`PathFinder application running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start PathFinder server:", err);
  process.exit(1);
});
