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
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react(), tailwindcss()],

  optimizeDeps: {
    exclude: ["maplibre-gl"],
  },

  server: {
    host: true,
    port: 5174,
    allowedHosts: [
      "goldeneye.ind.in",
      "www.goldeneye.ind.in",
    ],
  },

  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.ts",
    reporters: ["default", "html"],
    exclude: [
      "/node_modules/",
      "/dist/",
      "/cypress/",
      "/.{idea,git,cache,output,temp}/",
    ],
  },
});
