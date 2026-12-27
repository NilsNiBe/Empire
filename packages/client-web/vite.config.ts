import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/** Components get an own version of React's JSX runtime, which translates their texts (src/i18n/jsx-runtime.ts). */
function translatedJsx(): Plugin {
  const folder = fileURLToPath(new URL("./src/i18n/", import.meta.url));
  return {
    name: "translated-jsx",
    enforce: "pre",
    resolveId(id, importer) {
      const runtime = /^react\/(jsx-runtime|jsx-dev-runtime)$/.exec(id)?.[1];
      const from = importer?.replaceAll("\\", "/") ?? "";
      if (!runtime || !from.includes("/client-web/src/") || from.includes("/src/i18n/")) return null;
      return `${folder.replaceAll("\\", "/")}${runtime}.ts`;
    },
  };
}

export default defineConfig({
  // Relative links, so the build also runs in a subfolder such as github.io/Empire/.
  base: "./",
  plugins: [translatedJsx(), react()],
});
