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

export function parseEnvKeysForPrefixes(content: string, prefixes: string[]): string[] {
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("=")[0].trim())
    .filter((key) => prefixes.some((p) => key.startsWith(p)));
}

export function generateTypeDeclaration(keys: string[]): string {
  if (keys.length === 0) {
    return `/// <reference types="vite/client" />\n\ninterface ImportMetaEnv {\n  // No VITE_ variables found\n}\n\ninterface ImportMeta {\n  readonly env: ImportMetaEnv;\n}\n`;
  }

  const entries = keys.map((key) => `  readonly ${key}: string;`).join("\n");

  return `/// <reference types="vite/client" />\n\ninterface ImportMetaEnv {\n${entries}\n}\n\ninterface ImportMeta {\n  readonly env: ImportMetaEnv;\n}\n`;
}
