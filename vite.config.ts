import { reactRouter } from "@react-router/dev/vite";
import { defineConfig, loadEnv } from "vite";

import { appBasePath } from "./app-base-path";

export default defineConfig(({ mode }) => {
  // Server code reads its settings (DATABASE_PATH, TIME_ZONE, SECRET_KEY) from process.env; take them from .env too.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ""))) process.env[key] ??= value;
  const base = appBasePath();
  return {
    ...(process.env.E2E_TEST_DIR ? { cacheDir: `${process.env.E2E_TEST_DIR}/vite-cache` } : {}),
    // Assets are served under the base path too.
    base: base === "/" ? "/" : `${base}/`,
    // Finds every route's packages at startup. Found later, as routes first open, they make Vite reload the open page
    // (losing what was being typed, and failing browser tests at random).
    optimizeDeps: { entries: ["app/root.tsx", "app/routes/**/*.tsx"] },
    plugins: [reactRouter()],
    resolve: { tsconfigPaths: true },
  };
});
