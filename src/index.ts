import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";

export interface EnvTypesOptions {
  envFile?: string;
  outputFile?: string;
  prefix?: string;
}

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

export function parseEnvKeys(content: string, prefix: string = "VITE_"): string[] {
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("=")[0].trim())
    .filter((key) => key.startsWith(prefix));
}

export function generateTypeDeclaration(keys: string[]): string {
  if (keys.length === 0) {
    return `/// <reference types="vite/client" />\n\ninterface ImportMetaEnv {\n  // No VITE_ variables found\n}\n\ninterface ImportMeta {\n  readonly env: ImportMetaEnv;\n}\n`;
  }

  const entries = keys.map((key) => `  readonly ${key}: string;`).join("\n");

  return `/// <reference types="vite/client" />\n\ninterface ImportMetaEnv {\n${entries}\n}\n\ninterface ImportMeta {\n  readonly env: ImportMetaEnv;\n}\n`;
}

export function generateFromFile(envPath: string, outputPath: string, prefix: string = "VITE_"): string {
  const content = readFileSync(envPath, "utf-8");
  const keys = parseEnvKeys(content, prefix);
  const declaration = generateTypeDeclaration(keys);
  writeFileSync(outputPath, declaration, "utf-8");
  return declaration;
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

export function parseEnvKeysForPrefixes(content: string, prefixes: string[]): string[] {
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("=")[0].trim())
    .filter((key) => prefixes.some((p) => key.startsWith(p)));
}

function resolveEnvDir(config: ResolvedViteConfigLike): string {
  if (typeof config.envDir === "string") return config.envDir;
  return config.root;
}

export interface EnvTypesPlugin {
  name: string;
  configResolved: (config: ResolvedViteConfigLike) => void;
}

/**
 * Factory used by the default export. Exposed for tests and for consumers
 * that want to integrate the plugin into custom Vite-like pipelines.
 */
export function createEnvTypesPlugin(options: EnvTypesOptions = {}): EnvTypesPlugin {
  const { envFile = ".env", outputFile = "src/env.d.ts" } = options;

  return {
    name: "vite-plugin-env-types",
    configResolved(config: ResolvedViteConfigLike) {
      const envDir = resolveEnvDir(config);
      const envPath = resolve(envDir, envFile);
      const outPath = resolve(config.root, outputFile);
      const prefixes = resolvePrefixList(options, config);

      if (!existsSync(envPath)) return;
      const content = readFileSync(envPath, "utf-8");
      const keys = parseEnvKeysForPrefixes(content, prefixes);
      const declaration = generateTypeDeclaration(keys);
      writeFileSync(outPath, declaration, "utf-8");
    },
  };
}

export default function envTypesPlugin(options: EnvTypesOptions = {}): EnvTypesPlugin {
  return createEnvTypesPlugin(options);
}
