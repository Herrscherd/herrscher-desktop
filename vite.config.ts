import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  root: "ui",
  plugins: [svelte({ configFile: fileURLToPath(new URL("svelte.config.js", import.meta.url)) })],
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: { outDir: "dist", emptyOutDir: true, target: "es2023" },
  test: {
    root: "ui",
    env: { TZ: "Europe/Paris" },
    projects: [
      {
        extends: true,
        test: { name: "logic", exclude: [...configDefaults.exclude, "**/*.svelte.test.ts"] },
      },
      {
        extends: true,
        test: {
          name: "reactivity",
          include: ["**/*.svelte.test.ts"],
          environment: "./test/client.ts",
          server: { deps: { inline: [/svelte/] } },
        },
        resolve: { conditions: ["browser", "module", "development|production"] },
      },
    ],
  },
});
