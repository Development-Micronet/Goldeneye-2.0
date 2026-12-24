// import tailwindcss from "@tailwindcss/vite";
// import { defineConfig } from "vite";
// import { configDefaults } from "vitest/config";
// import react from "@vitejs/plugin-react";

// export default defineConfig({
//   plugins: [react(), tailwindcss()],
//   optimizeDeps: {
//     exclude: ["maplibre-gl"],
//   },
//   server: {
//     host: true,
//     port: 5174,
//     allowedHosts: ["goldeneye.ind.in", "www.goldeneye.ind.in"],
//   },

//   test: {
//     environment: "jsdom",
//     globals: true,
//     setupFiles: "./src/test/setup.ts",
//     reporters: ["default", "html"],
//     exclude: [...configDefaults.exclude],
//   },
// });


import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteStaticCopy } from "vite-plugin-static-copy";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: [
        {
          src: [
            "node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
            "node_modules/maplibre-gl/dist/maplibre-gl-shared.mjs",
          ],
          dest: "maplibre",
          rename: { stripBase: true },
        },
      ],
    }),
  ],

  optimizeDeps: {
    exclude: [
      "maplibre-gl",
      "@tailwindcss/vite",
      "@tailwindcss/oxide",
      "lightningcss",
    ],
  },

  server: {
    host: true,
    port: 5174,
    allowedHosts: [
      "goldeneye.ind.in",
      "www.goldeneye.ind.in",
    ],
  },

  preview: {
    host: true,
    port: 5174,
    allowedHosts: [
      "goldeneye.ind.in",
      "www.goldeneye.ind.in",
    ],
  },
});
