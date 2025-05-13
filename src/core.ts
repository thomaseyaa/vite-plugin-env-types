export interface EnvTypesOptions {
  envFile?: string;
  outputFile?: string;
  prefix?: string;
  /**
   * When true, the plugin reads `.env`, `.env.local`, `.env.{mode}` and
   * `.env.{mode}.local` in the same priority order as Vite's `loadEnv`.
   * Defaults to false to preserve previous single-file behaviour.
   */
  modeAware?: boolean;
  /**
   * Forces a specific mode to be used when `modeAware` is true. When omitted,
   * the plugin uses `config.mode` from the resolved Vite config.
   */
  mode?: string;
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

export interface KeyMetadata {
  /** Whether the key was found in every env file that was actually read. */
  required: boolean;
}

export function generateTypeDeclaration(
  keys: string[],
  metadata: Record<string, KeyMetadata> = {}
): string {
  if (keys.length === 0) {
    return `/// <reference types="vite/client" />\n\ninterface ImportMetaEnv {\n  // No VITE_ variables found\n}\n\ninterface ImportMeta {\n  readonly env: ImportMetaEnv;\n}\n`;
  }

  const entries = keys
    .map((key) => {
      const required = metadata[key]?.required ?? true;
      return required
        ? `  readonly ${key}: string;`
        : `  readonly ${key}: string | undefined;`;
    })
    .join("\n");

  return `/// <reference types="vite/client" />\n\ninterface ImportMetaEnv {\n${entries}\n}\n\ninterface ImportMeta {\n  readonly env: ImportMetaEnv;\n}\n`;
}
