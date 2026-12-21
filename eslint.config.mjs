import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,

  {
    rules: {
      "react/no-unescaped-entities": "off",
    },
  },

  globalIgnores([
    ".next/**",
    ".next-desktop/**",
    "dist-desktop/**",
    "electron/vendor/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;