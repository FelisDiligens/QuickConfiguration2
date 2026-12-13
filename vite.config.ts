/// <reference types="vitest" />
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";
import { coverageConfigDefaults } from "vitest/config";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: "react-devtools",
      transformIndexHtml(html) {
        return html.replace(
          "<!-- React Developer Tools (DO NOT REMOVE) -->",
          process.env.TAURI_ENV_DEBUG === "true"
            ? '<script src="http://localhost:8097"></script>'
            : "",
        );
      },
    },
  ],

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  // prevent vite from obscuring rust errors
  clearScreen: false,
  // tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
  },
  // to make use of `TAURI_DEBUG` and other env variables
  // https://tauri.studio/v1/api/config#buildconfig.beforedevcommand
  envPrefix: ["VITE_", "TAURI_"],
  build: {
    // Tauri supports es2021
    target:
      process.env.TAURI_ENV_PLATFORM === "windows" ? "chrome105" : "safari13",
    // don't minify for debug builds
    minify: process.env.TAURI_ENV_DEBUG !== "true" ? "esbuild" : false,
    // produce sourcemaps for debug builds
    sourcemap: process.env.TAURI_ENV_DEBUG === "true",

    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "index.html"),
        dnd: path.resolve(__dirname, "dnd-window.html"),
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/setupVitest.ts",
    silent: "passed-only",
    coverage: {
      provider: "v8",
      reporter: ["html"],
      exclude: ["src-tauri/**", ...coverageConfigDefaults.exclude],
      include: [
        "src/components/**/*.{ts,tsx}",
        "src/hooks/**/*.{ts,tsx}",
        "src/lib/**/*.{ts,tsx}",
        "src/services/**/*.{ts,tsx}",
        "src/stores/**/*.{ts,tsx}",
        "src/utils/**/*.{ts,tsx}",
        "src/views/**/*.{ts,tsx}",
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
