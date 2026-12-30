// Lets `npm test` read the project's "@/..." imports without a build step.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.startsWith("@/")) return next(specifier, context);
    const base = root + specifier.slice(2);
    const file = [base, `${base}.ts`, `${base}/index.ts`].find((f) => /\.\w+$/.test(f) && existsSync(f));
    return next(file ? pathToFileURL(file).href : specifier, context);
  },
});
