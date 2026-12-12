import { defineConfig } from "cf/config";

export default defineConfig(({ mode }) => ({
  worker: {
    name: mode === "preview" ? "redefine-demo-preview" : "redefine-demo",
    compatibilityDate: "2026-12-08",
    workersDev: false,
    previewUrls: true,
    domains: [
      mode === "preview" ? "redefine-preview.ohevan.com" : "redefine.ohevan.com",
    ],
    assets: {
      notFoundHandling: "404-page",
    },
  },
}));
