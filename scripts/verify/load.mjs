/**
 * Load a TypeScript module from `src/` into plain Node.
 *
 * The libs import generated data and use TS syntax Node's type-stripping will
 * not take, so each entry point is bundled with esbuild (already present via
 * Vite) into a temporary ESM file and imported from there. Bundles are cached
 * per process, so a dozen suites importing `portfolio.ts` pay for one build.
 */
import { build } from "esbuild";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const outDir = mkdtempSync(join(tmpdir(), "buyrisk-verify-"));
const cache = new Map();
let cleanupRegistered = false;

/**
 * Import a module from the site source, e.g. `load("src/lib/portfolio.ts")`.
 * Returns the module's exports.
 */
export async function load(relPath) {
  if (cache.has(relPath)) return cache.get(relPath);
  if (!cleanupRegistered) {
    cleanupRegistered = true;
    process.on("exit", () => {
      try {
        rmSync(outDir, { recursive: true, force: true });
      } catch {
        /* a leftover temp dir is not worth failing a build over */
      }
    });
  }
  const outfile = join(outDir, `${relPath.replace(/[\\/.]/g, "_")}.mjs`);
  await build({
    entryPoints: [join(ROOT, relPath)],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile,
    logLevel: "silent",
  });
  const mod = await import(pathToFileURL(outfile).href);
  cache.set(relPath, mod);
  return mod;
}

/** Shorthand for the shared libraries. */
export const lib = (name) => load(`src/lib/${name}.ts`);

/** Shorthand for a committed generated dataset. */
export const data = (name) => load(`src/data/generated/${name}.ts`);
