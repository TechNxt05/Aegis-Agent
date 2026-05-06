import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: { index: "src/index.ts" },
    format: ["esm", "cjs"],
    dts: true,
    sourcemap: true,
    clean: true,
    splitting: false,
    treeshake: true,
    target: "node18",
    outDir: "dist",
    outExtension({ format }) {
      return { js: format === "esm" ? ".js" : ".cjs" };
    },
  },
  {
    entry: { cli: "src/cli.ts" },
    format: ["cjs"],
    sourcemap: true,
    clean: false,
    banner: {
      js: "#!/usr/bin/env node",
    },
    target: "node18",
    outDir: "dist",
    outExtension() {
      return { js: ".cjs" };
    },
  },
]);
