import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from 'path';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ["air.adartis.fi"],
  },
  resolve: {
    alias: {
      'host': path.resolve(__dirname, 'src/host')
    }
  },
  base: ''
});
