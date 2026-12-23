import { defineConfig, loadEnv } from "vite";
import { cpSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
for (const dir of ["Assets", "Workers", "ThirdParty"])
  cpSync("node_modules/cesium/Build/Cesium/" + dir, "public/cesium/" + dir, {
    recursive: true,
  });
const loadMiddleware = async (mode) => {
  const { middleware } = await import(
    pathToFileURL(resolve(process.cwd(), "server/api.mjs")).href
  );
  return middleware(loadEnv(mode, process.cwd(), "SERPAPI_"));
};
export default defineConfig(({ mode, command }) => ({
  plugins:
    command === "serve"
      ? [
          {
            name: "wanderbound",
            async configureServer(s) {
              s.middlewares.use(await loadMiddleware(mode));
            },
            async configurePreviewServer(s) {
              s.middlewares.use(await loadMiddleware(mode));
            },
          },
        ]
      : [],
  server: {
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/data/**"] },
  },
  define: { CESIUM_BASE_URL: JSON.stringify("/cesium/") },
}));
