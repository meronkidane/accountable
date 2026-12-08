import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

import { devServer, missingSetting } from "../scripts/setup.mjs";

const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8765);
// The tests set their own cache so they can't disturb a running copy.
const cacheDir = process.env.ACCOUNTABLE_VITE_CACHE ?? "node_modules/.vite";

// Set by npm run dev:local -- --wifi, which makes the app reachable from phones on the same Wi-Fi.
const server = devServer({
  wifi: process.env.ACCOUNTABLE_WIFI === "1",
  apiPort,
  supabaseUrl: process.env.SUPABASE_URL,
});

// The unit tests never reach Supabase, so any address will do for them.
const UNIT_TEST_SETTINGS = { SUPABASE_URL: "http://supabase.test", SUPABASE_PUBLISHABLE_KEY: "unit-test-key" };

/** The only settings the browser gets. Everything else in the environment stays out of the bundle. */
function browserSettings() {
  const env = process.env.VITEST ? { ...UNIT_TEST_SETTINGS, ...process.env } : process.env;
  const supabaseUrl = process.env.VITEST ? env.SUPABASE_URL : server.supabaseUrl;
  const settings = { SUPABASE_URL: supabaseUrl, SUPABASE_PUBLISHABLE_KEY: env.SUPABASE_PUBLISHABLE_KEY };
  // npm run dev has already checked these, so this stops a build without them, with the same words.
  const problem = missingSetting(env);
  if (problem) throw new Error(problem);
  return Object.fromEntries(
    Object.entries(settings).map(([name, value]) => [`import.meta.env.${name}`, JSON.stringify(value)]),
  );
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  cacheDir,
  define: browserSettings(),
  server: {
    host: server.host,
    port: webPort,
    strictPort: true,
    // This is the address the browser uses, so it guards the customer data. By
    // default, pages on other local ports can call /api through it, and it serves
    // the whole repo, database included.
    cors: false,
    fs: { allow: [".", "../node_modules", cacheDir] },
    proxy: server.proxy,
  },
  // Listed up front, or Vite finds them during a first visit and reloads the page.
  optimizeDeps: {
    include: [
      "react",
      "react-dom",
      "react-dom/client",
      "react-router",
      "react-router/dom",
      "@tanstack/react-query",
      "@tanstack/react-table",
      "recharts",
      "@dnd-kit/core",
      "radix-ui",
      "cmdk",
      "react-hook-form",
      "@hookform/resolvers/zod",
      "zod",
      "date-fns",
      "sonner",
      "lucide-react",
      "@supabase/auth-js",
    ],
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "../scripts/*.test.mjs", "../.claude/hooks/*.test.mjs"],
    setupFiles: ["src/test-setup.ts"],
    restoreMocks: true,
    // A leftover .only would skip the rest of its file and still pass.
    allowOnly: false,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // main.tsx only mounts the app, and the rest are the tests and their helpers.
      exclude: [
        "src/main.tsx",
        "src/**/*.test.{ts,tsx}",
        "src/test-setup.ts",
        "src/test-utils.tsx",
        "src/test-screen.ts",
      ],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
