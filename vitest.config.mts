import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const root = process.cwd();
const testDatabaseUrl = `file:${resolve(root, "data/test.sqlite")}`;

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/test\//, replacement: `${root}/test/` },
      { find: /^@\//, replacement: `${root}/src/` },
      { find: "server-only", replacement: resolve(root, "test/stubs/server-only.ts") },
    ],
  },
  test: {
    environment: "node",
    globalSetup: ["./test/global-setup.ts"],
    setupFiles: ["./test/setup.ts"],
    fileParallelism: false,
    pool: "forks",
    testTimeout: 15_000,
    hookTimeout: 30_000,
    env: {
      DATABASE_URL: testDatabaseUrl,
      OTP_PEPPER: "test-pepper",
      DEMO_OTP: "true",
      FEISHU_APP_ID: "test-app-id",
      FEISHU_APP_SECRET: "test-app-secret",
      FEISHU_ARTICLES_TTL_MS: "300000",
      SITE_ORIGIN: "http://localhost:3001",
      TRUST_PROXY: "false",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "**/*.d.ts",
        "src/app/**/layout.tsx",
        "src/components/ui/**",
      ],
      thresholds: {
        statements: 85,
        branches: 75,
        functions: 85,
        lines: 88,
      },
    },
  },
});
