import nextJest from "next/jest.js";

// next/jest compiles TypeScript and JSX with SWC, like the Next.js build does.
const createJestConfig = nextJest({ dir: "./" });

export default createJestConfig({
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/$1" },
  // Only *.test.ts(x) files are suites; __tests__/helpers holds shared test code.
  testMatch: ["<rootDir>/__tests__/**/*.test.{ts,tsx}"],
  // Playwright specs (e2e/) are run by Playwright, not Jest.
  testPathIgnorePatterns: ["/node_modules/", "/.next/", "/e2e/"],
});
