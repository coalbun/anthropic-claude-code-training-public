import { defineConfig } from "vitest/config"

/**
 * Tests are plain Node — no jsdom. Everything under test here is money math,
 * date bucketing, and serialization, none of which needs a DOM. Keeping the
 * environment out of the way is what makes `npm test` fast enough to run
 * before every push.
 */
export default defineConfig({
  // Vite 8 resolves the @/ path alias from tsconfig.json natively.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
})
