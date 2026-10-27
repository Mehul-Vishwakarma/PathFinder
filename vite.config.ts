import { defineConfig, Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

import { createApiApp } from "./server/app";

function expressApiPlugin(): Plugin {
  return {
    name: "express-api-backend",
    configureServer(server) {
      server.middlewares.use(createApiApp());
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
