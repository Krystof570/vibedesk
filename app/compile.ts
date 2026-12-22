import { resolveReference } from "../project-index";
import type { WebAssets } from "../web-assets";

const adapters: Record<string, string> = {
  react: [
    "Children",
    "Component",
    "Fragment",
    "PureComponent",
    "StrictMode",
    "Suspense",
    "cloneElement",
    "createContext",
    "createElement",
    "createRef",
    "forwardRef",
    "isValidElement",
    "lazy",
    "memo",
    "startTransition",
    "use",
    "useCallback",
    "useContext",
    "useDeferredValue",
    "useEffect",
    "useId",
    "useLayoutEffect",
    "useMemo",
    "useOptimistic",
    "useReducer",
    "useRef",
    "useState",
    "useSyncExternalStore",
    "useTransition",
  ]
    .map((name) => "export const " + name + " = React." + name)
    .join(";\n"),
  "react-dom": "export const {createPortal,flushSync} = runtime;",
  "react-dom/client": "export const {createRoot,hydrateRoot} = runtime;",
  "react/jsx-runtime": "export const {Fragment,jsx,jsxs} = runtime;",
};

let compiler: Promise<typeof import("esbuild-wasm")> | undefined;
let reactRuntime: Promise<string> | undefined;

export function scriptEntry(
  files: Record<string, string>,
  page = "index.html",
) {
  const html = files[page] || "";
  const modules = [...html.matchAll(/<script\b[^>]*>/gi)].filter(([tag]) =>
    /\btype\s*=\s*["']?module(?:["'\s>])/i.test(tag),
  );
  for (const [tag] of modules) {
    const source = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    const path = source && resolveRelative(source, page);
    if (path && /\.(?:[cm]?js|jsx|tsx?)$/i.test(path) && Object.hasOwn(files, path))
      return path;
  }
  if (page && page !== "index.html") return;
  return [
    "main.tsx",
    "index.tsx",
    "main.jsx",
    "index.jsx",
    "main.ts",
    "index.ts",
    "src/main.tsx",
    "src/index.tsx",
    "src/main.jsx",
    "src/index.jsx",
    "src/main.ts",
    "src/index.ts",
  ].find((path) => Object.hasOwn(files, path));
}

function resolveRelative(path: string, importer: string) {
  const segments = importer.split("/").slice(0, -1);
  for (const name of path.split("/")) {
    if (name === "." || !name) continue;
    if (name === "..") {
      if (!segments.length) return undefined;
      segments.pop();
    } else segments.push(name);
  }
  return segments.join("/");
}

export async function compilePreview(
  files: Record<string, string>,
  entry: string,
  assets?: WebAssets,
) {
  const supported = Object.entries(files).filter(([path]) =>
    /\.(?:[cm]?js|tsx?|jsx|css|json)$/.test(path),
  );
  if (
    supported.length > 100 ||
    supported.reduce((total, [, source]) => total + source.length, 0) > 1000000
  )
    throw Error("Limit náhledu je 100 zdrojových souborů a 1 milion znaků.");
  compiler ??= import("esbuild-wasm")
    .then(async (module) => {
      await module.initialize({
        wasmURL: "/preview-compiler.wasm",
        worker: true,
      });
      return module;
    })
    .catch((error) => {
      compiler = undefined;
      throw error;
    });
  reactRuntime ??= fetch("/preview-react.js", { credentials: "same-origin" })
    .then((response) => {
      if (!response.ok) throw Error("Chybí knihovna React pro náhled.");
      return response.text();
    })
    .catch((error) => {
      reactRuntime = undefined;
      throw error;
    });
  const [builder, runtime] = await Promise.all([compiler, reactRuntime]);
  const result = await builder.build({
    entryPoints: [entry],
    bundle: true,
    outfile: "bundle.js",
    write: false,
    target: "es2022",
    jsx: "automatic",
    platform: "browser",
    format: "iife",
    logLevel: "silent",
    plugins: [
      {
        name: "VibeDesk workspace",
        setup(build) {
          build.onResolve({ filter: /.*/ }, (args) => {
            if (args.kind === "entry-point")
              return { path: entry, namespace: "workspace" };
            if (Object.hasOwn(adapters, args.path))
              return { path: args.path, namespace: "react" };
            const image = assets && (
              args.kind === "url-token" || args.path.startsWith(".") || args.path.startsWith("/")
            ) && resolveReference(assets, args.importer, args.path);
            if (image) return { path: image, namespace: "image" };
            if (args.path.startsWith(".")) {
              const path = resolveRelative(args.path, args.importer);
              if (path) {
                const match = [
                  "",
                  ".tsx",
                  ".ts",
                  ".jsx",
                  ".js",
                  ".css",
                  ".json",
                  "/index.tsx",
                  "/index.ts",
                  "/index.jsx",
                  "/index.js",
                ]
                  .map((ext) => path + ext)
                  .find((candidate) => Object.hasOwn(files, candidate));
                if (match) return { path: match, namespace: "workspace" };
              }
            }
            return {
              errors: [
                {
                  text:
                    "Nedostupný import " + args.path + " v " + args.importer,
                },
              ],
            };
          });
          build.onLoad({ filter: /.*/, namespace: "react" }, (args) => ({
            contents:
              "const runtime=globalThis.__VibeDeskReact; const React=runtime.React; export default React;\n" +
              adapters[args.path],
            loader: "js",
          }));
          build.onLoad({ filter: /.*/, namespace: "workspace" }, (args) => {
            const suffix = args.path.split(".").at(-1)?.toLowerCase();
            const extension = suffix === "mjs" || suffix === "cjs" ? "js" : suffix;
            if (
              extension !== "ts" &&
              extension !== "tsx" &&
              extension !== "js" &&
              extension !== "jsx" &&
              extension !== "css" &&
              extension !== "json"
            )
              return {
                errors: [{ text: "Nepodporovaný typ souboru " + args.path }],
              };
            return { contents: files[args.path], loader: extension };
          });
          build.onLoad({ filter: /.*/, namespace: "image" }, (args) => ({
            contents: Uint8Array.from(atob(assets![args.path]), (char) => char.charCodeAt(0)),
            loader: "dataurl",
          }));
        },
      },
    ],
  });
  const js =
    result.outputFiles?.find((file) => file.path.endsWith(".js"))?.text || "";
  const css =
    result.outputFiles?.find((file) => file.path.endsWith(".css"))?.text || "";
  return { js: runtime + "\n" + js, css };
}
