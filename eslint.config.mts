import obsidianmd from "eslint-plugin-obsidianmd";
import globals from "globals";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig(
  globalIgnores([
    "node_modules",
    "coverage",
    "main.js",
    "learn-branch/**",
    "package-lock.json",
    ".p5-alpha-vault-*",
    "versions.json",
  ]),
  {
    languageOptions: {
      globals: {
        ...globals.browser,
      },
      parserOptions: {
        projectService: {
          allowDefaultProject: [
            "eslint.config.mts",
            "esbuild.config.mjs",
            "scripts/*.mjs",
            "scripts/lib/*.mjs",
            "manifest.json",
          ],
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 16,
        },
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".json"],
      },
    },
  },
  {
    files: ["tests/**/*.ts", "scripts/**/*.mjs", "esbuild.config.mjs"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  ...obsidianmd.configs.recommended,
  {
    // These modules are deliberately runtime-neutral and their timers do not touch a window DOM.
    files: [
      "src/infrastructure/deepseek/deepseek-client.ts",
      "src/infrastructure/deepseek/deepseek-retry.ts",
    ],
    rules: {
      "obsidianmd/no-global-this": "off",
    },
  },
  {
    // The minimum supported app version predates declarative settings search.
    files: ["src/ui/settings-tab.ts"],
    rules: {
      "obsidianmd/settings-tab/prefer-setting-definitions": "off",
      "obsidianmd/ui/sentence-case": "off",
    },
  },
  {
    // This is a Node-only live contract adapter; plugin runtime code still uses requestUrl.
    files: ["tests/contract/**/*.ts"],
    rules: {
      "no-restricted-globals": "off",
    },
  },
  {
    // This Node-only QA helper deliberately constructs a disposable Vault
    // with Obsidian's default configuration directory for a cold-install test.
    files: ["scripts/prepare-p5-alpha-vault.mjs"],
    rules: {
      "obsidianmd/hardcoded-config-path": "off",
    },
  },
  {
    // Prototype generation is a Node CLI, so progress output, fetch, and Node timers are intentional.
    files: ["scripts/generate-prototype-sketches.mjs"],
    rules: {
      "no-console": "off",
      "no-restricted-globals": "off",
      "obsidianmd/prefer-window-timers": "off",
      "obsidianmd/rule-custom-message": "off",
    },
  },
);
