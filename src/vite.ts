import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { dirname, resolve } from "path";
import {
  EnvTypesOptions,
  KeyMetadata,
  generateTypeDeclaration,
  generateZodSchema,
  parseEnvEntries,
} from "./core";

/**
 * Minimal shape of Vite's ResolvedConfig that the plugin relies on.
 * Mirrors the public fields exposed since Vite 5.
 */
export interface ResolvedViteConfigLike {
  root: string;
  mode?: string;
  command?: "build" | "serve";
  envDir?: string | false;
  envPrefix?: string | string[];
}

/**
 * Detects the major Vite version available in the current project.
 * Returns null when no Vite installation can be resolved.
 */
export function detectViteMajor(cwd: string = process.cwd()): number | null {
  try {
    const pkgPath = require.resolve("vite/package.json", { paths: [cwd] });
    const pkg = JSON.parse(readFileSync(pkgPath, "utf-8")) as { version?: string };
    if (!pkg.version) return null;
    const major = parseInt(pkg.version.split(".")[0], 10);
    return Number.isFinite(major) ? major : null;
  } catch {
    return null;
  }
}

/**
 * Returns the list of env prefixes Vite would consider for the config.
 * Vite 5 and Vite 6 differ in how they normalize `envPrefix` (string vs string[]),
 * so we normalize to an array here.
 */
export function resolvePrefixList(options: EnvTypesOptions, config: ResolvedViteConfigLike): string[] {
  if (options.prefix) return [options.prefix];
  const envPrefix = config.envPrefix;
  if (typeof envPrefix === "string") return [envPrefix];
  if (Array.isArray(envPrefix) && envPrefix.length > 0) return [...envPrefix];
  return ["VITE_"];
}

export function resolveEnvDir(config: ResolvedViteConfigLike): string {
  if (typeof config.envDir === "string") return config.envDir;
  return config.root;
}

export interface DevServerLike {
  watcher: {
    add: (path: string) => void;
    on: (event: "change" | "add", handler: (path: string) => void) => void;
  };
}

export interface EnvTypesPlugin {
  name: string;
  configResolved: (config: ResolvedViteConfigLike) => void;
  configureServer?: (server: DevServerLike) => void;
}

/**
 * Resolves the ordered list of env files that the plugin should read. Mirrors
 * Vite's `loadEnv` priority: `.env`, `.env.local`, `.env.{mode}`, `.env.{mode}.local`.
 */
export function resolveEnvFiles(
  options: EnvTypesOptions,
  config: ResolvedViteConfigLike
): string[] {
  const envDir = resolveEnvDir(config);
  if (!options.modeAware) {
    return [resolve(envDir, options.envFile ?? ".env")];
  }
  const mode = options.mode ?? config.mode ?? "development";
  return [
    resolve(envDir, ".env"),
    resolve(envDir, ".env.local"),
    resolve(envDir, `.env.${mode}`),
    resolve(envDir, `.env.${mode}.local`),
  ];
}

/**
 * Reads each candidate env file, parses VITE keys and merges them in priority
 * order, deduplicating while preserving first-seen ordering. Tracks per-key
 * metadata indicating whether the key was present in every env file actually
 * read (used to decide between `string` and `string | undefined` in the
 * generated declaration).
 */
export function aggregateEnvKeys(envFiles: string[], prefixes: string[]): {
  keys: string[];
  readFiles: string[];
  metadata: Record<string, KeyMetadata>;
} {
  const seen = new Set<string>();
  const keys: string[] = [];
  const readFiles: string[] = [];
  const presence: Record<string, Set<number>> = {};
  const inferred: Record<string, KeyMetadata["inferred"]> = {};

  envFiles.forEach((envPath, index) => {
    if (!existsSync(envPath)) return;
    readFiles.push(envPath);
    const content = readFileSync(envPath, "utf-8");
    for (const entry of parseEnvEntries(content, prefixes)) {
      if (!seen.has(entry.key)) {
        seen.add(entry.key);
        keys.push(entry.key);
        inferred[entry.key] = entry.inferred;
      } else if (inferred[entry.key] && inferred[entry.key] !== entry.inferred) {
        // Conflicting inferences across layers fall back to string.
        inferred[entry.key] = "string";
      }
      if (!presence[entry.key]) presence[entry.key] = new Set();
      presence[entry.key].add(index);
    }
  });

  const readIndexes = envFiles
    .map((path, index) => (readFiles.includes(path) ? index : -1))
    .filter((i) => i >= 0);

  const metadata: Record<string, KeyMetadata> = {};
  for (const key of keys) {
    metadata[key] = {
      required: readIndexes.every((i) => presence[key].has(i)),
      inferred: inferred[key],
    };
  }

  return { keys, readFiles, metadata };
}

/**
 * Generates the declaration for the resolved Vite config and writes it to
 * disk, returning the new declaration content. When the in-memory cache
 * matches the freshly computed content, the on-disk write is skipped.
 */
function emitWithCache(
  options: EnvTypesOptions,
  config: ResolvedViteConfigLike,
  cached: string | null
): string | null {
  const outputFile = options.outputFile ?? "src/env.d.ts";
  const outPath = resolve(config.root, outputFile);
  const prefixes = resolvePrefixList(options, config);
  const envFiles = resolveEnvFiles(options, config);

  const { keys, readFiles, metadata } = aggregateEnvKeys(envFiles, prefixes);
  if (readFiles.length === 0) return cached;

  const declaration = generateTypeDeclaration(keys, metadata);
  writeIfChanged(outPath, declaration, cached);

  if (options.zod) {
    const schemaFile =
      typeof options.zod === "object" && options.zod.schemaFile
        ? options.zod.schemaFile
        : "src/env.schema.ts";
    const schemaPath = resolve(config.root, schemaFile);
    const schema = generateZodSchema(keys, metadata);
    writeIfChanged(schemaPath, schema, null);
  }

  return declaration;
}

function writeIfChanged(outPath: string, content: string, cached: string | null): void {
  if (cached === content && existsSync(outPath)) return;
  if (existsSync(outPath)) {
    const current = readFileSync(outPath, "utf-8");
    if (current === content) return;
  }
  const outDir = dirname(outPath);
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  writeFileSync(outPath, content, "utf-8");
}

/**
 * Factory used by the default export. Exposed for tests and for consumers
 * that want to integrate the plugin into custom Vite-like pipelines.
 */
export function createEnvTypesPlugin(options: EnvTypesOptions = {}): EnvTypesPlugin {
  let resolvedConfig: ResolvedViteConfigLike | null = null;
  let lastDeclaration: string | null = null;

  return {
    name: "vite-plugin-env-types",
    configResolved(config: ResolvedViteConfigLike) {
      resolvedConfig = config;
      lastDeclaration = emitWithCache(options, config, lastDeclaration);
    },
    configureServer(server: DevServerLike) {
      if (!resolvedConfig) return;
      const watched = new Set(resolveEnvFiles(options, resolvedConfig));
      // Vite's chokidar watcher tolerates non-existing paths; adding the paths
      // means we will be notified when files are created later without
      // emitting a "file not found" warning on the very first dev start.
      for (const path of watched) server.watcher.add(path);
      const handle = (changed: string) => {
        if (resolvedConfig && watched.has(changed)) {
          lastDeclaration = emitWithCache(options, resolvedConfig, lastDeclaration);
        }
      };
      server.watcher.on("change", handle);
      server.watcher.on("add", handle);
    },
  };
}
