import { copyFile } from "node:fs/promises";
import { build } from "esbuild";

await Promise.all([
  copyFile(
    "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
    "public/pdf.worker.min.mjs",
  ),
  copyFile("node_modules/pptxgenjs/dist/pptxgen.bundle.js", "public/pptx.js"),
  copyFile(
    "node_modules/esbuild-wasm/esbuild.wasm",
    "public/preview-compiler.wasm",
  ),
  build({
    entryPoints: ["scripts/preview-runtime.mjs"],
    outfile: "public/preview-react.js",
    bundle: true,
    minify: true,
    format: "iife",
    globalName: "__VibeDeskReact",
    legalComments: "linked",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
  }),
]);
