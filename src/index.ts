import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";

export interface EnvTypesOptions {
  envFile?: string;
  outputFile?: string;
  prefix?: string;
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

export default function envTypesPlugin(options: EnvTypesOptions = {}) {
  const { envFile = ".env", outputFile = "src/env.d.ts", prefix = "VITE_" } = options;

  return {
    name: "vite-plugin-env-types",
    configResolved(config: { root: string }) {
      const envPath = resolve(config.root, envFile);
      const outPath = resolve(config.root, outputFile);

      if (existsSync(envPath)) {
        generateFromFile(envPath, outPath, prefix);
      }
    },
  };
}
