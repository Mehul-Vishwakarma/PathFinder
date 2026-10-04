import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// PathFinder frontend — talks directly to the FastAPI backend via VITE_API_BASE_URL.
// Demo-port (1): Tailwind v4 via @tailwindcss/vite; existing global.css preserved.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: false,
  },
  preview: {
    port: 4173,
  },
});
