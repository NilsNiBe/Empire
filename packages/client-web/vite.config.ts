import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Relative links, so the build also runs in a subfolder such as github.io/Empire/.
  base: "./",
  plugins: [react()],
});
