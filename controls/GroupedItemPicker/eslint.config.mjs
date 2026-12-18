import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import powerApps from "@microsoft/eslint-plugin-power-apps";

export default tseslint.config(
  { ignores: ["**/generated/**", "out/**", "node_modules/**", "*.config.*"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { "@microsoft/power-apps": powerApps },
  },
  powerApps.configs.paCheckerHosted,
  {
    languageOptions: {
      globals: { ...globals.browser, ComponentFramework: "readonly" },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
);
