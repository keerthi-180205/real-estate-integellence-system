import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // In development the API runs separately: uvicorn backend.main:app --reload
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
});
