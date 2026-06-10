import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import requireTestid from "./eslint-rules/require-testid.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".amplify/**",
  ]),
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["plopfile.mjs", "eslint-rules/**"],
    rules: { "import/no-anonymous-default-export": "off" },
  },
  // Local rule: enforce the data-testid E2E contract on form controls and
  // primary/submit buttons. Starts at "warn"; promote to "error" once the tree
  // is clean. See eslint-rules/require-testid.mjs.
  {
    files: ["**/*.{tsx,jsx}"],
    plugins: { ecv: { rules: { "require-testid": requireTestid } } },
    rules: { "ecv/require-testid": "warn" },
  },
]);

export default eslintConfig;
