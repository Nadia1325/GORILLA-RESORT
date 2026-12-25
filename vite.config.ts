import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import http from "http";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
        // Keep-alive avoids "Connection: close", which makes Node reset slow
        // responses (e.g. images read from the database) before they finish.
        agent: new http.Agent({ keepAlive: true }),
      },
    },
  },
});
