import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The web app runs on 5173; the lab runner (server/index.ts) on 5174.
// Both bind to 127.0.0.1 only — nothing here is reachable from your network.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:5174" },
  },
});
