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
  /**
   * When set, the plugin emits a runtime zod schema alongside the type
   * declaration. Pass an object with a `schemaFile` path to control the
   * output location. Defaults to `src/env.schema.ts`.
   */
  zod?: boolean | { schemaFile?: string };
}

/**
 * Strips a leading UTF-8 byte order mark and normalizes Windows line endings.
 * Env files committed from Windows editors frequently start with a BOM that
 * breaks our prefix matching on the first key.
 */
function normalizeContent(content: string): string {
  const stripped = content.charCodeAt(0) === 0xfeff ? content.slice(1) : content;
  return stripped.replace(/\r\n/g, "\n");
}

export function parseEnvKeys(content: string, prefix: string = "VITE_"): string[] {
  return normalizeContent(content)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("=")[0].trim())
    .filter((key) => key.startsWith(prefix));
}

export function parseEnvKeysForPrefixes(content: string, prefixes: string[]): string[] {
  return normalizeContent(content)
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

export function generateZodSchema(
  keys: string[],
  metadata: Record<string, KeyMetadata> = {}
): string {
  if (keys.length === 0) {
    return `import { z } from "zod";\n\nexport const envSchema = z.object({});\nexport type Env = z.infer<typeof envSchema>;\n`;
  }
  const entries = keys
    .map((key) => {
      const required = metadata[key]?.required ?? true;
      const base = "z.string()";
      return required ? `  ${key}: ${base},` : `  ${key}: ${base}.optional(),`;
    })
    .join("\n");
  return `import { z } from "zod";\n\nexport const envSchema = z.object({\n${entries}\n});\n\nexport type Env = z.infer<typeof envSchema>;\n`;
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
