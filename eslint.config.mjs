import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import metadataRules from "./eslint-rules/no-theme-color-in-metadata.mjs";

const eslintConfig = defineConfig(
  ...nextVitals,
  ...nextTs,
  {
    plugins: { metadata: metadataRules },
    rules: { "metadata/no-theme-color-in-metadata": "error" },
  },
  {
    files: ["src/components/marketing/KernLanyardPass.jsx"],
    // This imperative canvas renderer intentionally refreshes refs for its animation loop and JSX canvas targets.
    rules: { "react-hooks/refs": "off" },
  },
  {
    files: ["src/components/marketing/neural-brain/**"],
    // Vendored Framer export (published minified bundle), not our source.
    // It ships @ts-nocheck and refreshes refs inside its own render path by design,
    // so the project's strict rules cannot be satisfied without rewriting vendor code.
    // Treat it as a third-party artifact: never edit it to chase lint output.
    rules: {
      "@typescript-eslint/ban-ts-comment": "off",
      "react-hooks/refs": "off",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["src/components/charts/framer/framer-shim.ts"],
    // Editor-only Framer shim: the property-control registration signature is
    // fixed by Framer's API, so its arguments are intentionally ignored. An
    // underscore prefix marks that intent for every future shim function.
    rules: { "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }] },
  },
  {
    // Vendored third-party build, not our source: the Framer CrumpledPaperReveal
    // module is shipped minified by Framer and is consumed as-is (its only edit is
    // rewriting two imports to local shims). It fails several rules that are
    // meaningless for generated code — notably react-hooks/refs for its WebGL
    // engine — so lint the directory containing the shims but not the bundle.
    ignores: ["src/components/charts/framer/CrumpledPaperReveal.js"],
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".cloudflare/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "test-results/**",
    "playwright-report/**",
    // Generated build artifact: CI verifies it byte-for-byte against the
    // esbuild output of tv-nav/src/tv-nav.ts, so it must never be edited —
    // including to chase lint output.
    "tv-nav/tv-nav.bundle.js",
  ]),
);

export default eslintConfig;
