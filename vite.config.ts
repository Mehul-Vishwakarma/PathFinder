import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

import { createApiApp } from "./server/app";

/**
 * Mounts the Express API as Vite middleware so `npm run dev` serves the SPA
 * and the API from a single origin on a single port.
 *
 * The route table comes from `createApiApp()` - the same factory the
 * production server uses, so the two can never drift apart.
 */
function expressApiPlugin(): Plugin {
  return {
    name: "express-api-backend",
    configureServer(server) {
      server.middlewares.use(createApiApp());
    },
  };
}

/** Routes that should be indexed by search engines. */
const PUBLIC_ROUTES = ["/", "/login", "/demo", "/hire"];

/**
 * Generates robots.txt and sitemap.xml at build time so crawlers get the
 * correct host without hardcoding a domain into the source tree.
 *
 * The base URL comes from SITE_URL, falling back to the Render service name.
 */
function seoAssetsPlugin(): Plugin {
  return {
    name: "seo-assets",
    apply: "build",
    generateBundle() {
      const siteUrl = (process.env.SITE_URL || "https://pathfinder.onrender.com").replace(
        /\/+$/,
        ""
      );

      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: [
          "User-agent: *",
          "Allow: /",
          "Disallow: /dashboard",
          "Disallow: /roadmap",
          "Disallow: /skills",
          "Disallow: /assessment",
          "Disallow: /tutor",
          "Disallow: /set-goal",
          "Disallow: /reset-password",
          "",
          `Sitemap: ${siteUrl}/sitemap.xml`,
          "",
        ].join("\n"),
      });

      const urls = PUBLIC_ROUTES.map(
        (route) =>
          `  <url><loc>${siteUrl}${route === "/" ? "/" : route}</loc></url>`
      ).join("\n");

      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          urls,
          "</urlset>",
          "",
        ].join("\n"),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), expressApiPlugin(), seoAssetsPlugin()],
  server: {
    port: 3000,
    host: "127.0.0.1",
    strictPort: true,
  },
});
