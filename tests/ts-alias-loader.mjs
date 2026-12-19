import { register } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

const hooksCode = `
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const rootDir = ${JSON.stringify(process.cwd())};

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") {
    return nextResolve("next/server.js", context);
  }
  if (specifier.startsWith("@/")) {
    const rel = specifier.slice(2);
    const candidates = [
      path.join(rootDir, "src", rel + ".ts"),
      path.join(rootDir, "src", rel + ".tsx"),
      path.join(rootDir, "src", rel, "index.ts"),
      path.join(rootDir, "src", rel),
    ];
    for (const candidate of candidates) {
      if (existsSync(candidate)) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
  }
  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    !path.extname(specifier) &&
    context.parentURL?.startsWith("file:")
  ) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    for (const ext of [".ts", ".tsx", ".mts", ".mjs"]) {
      const candidate = path.resolve(parentDir, specifier + ext);
      if (existsSync(candidate)) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
  }
  return nextResolve(specifier, context);
}
`;

register(
  `data:text/javascript;base64,${Buffer.from(hooksCode).toString("base64")}`,
  pathToFileURL(path.join(process.cwd(), "package.json"))
);
