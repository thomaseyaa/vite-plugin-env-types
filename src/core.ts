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

export type InferredType = "string" | "number" | "boolean";

export interface ParsedEntry {
  key: string;
  value: string;
  inferred: InferredType;
}

const BOOLEAN_VALUES = new Set(["true", "false"]);

export function inferType(value: string): InferredType {
  if (value === "") return "string";
  if (BOOLEAN_VALUES.has(value.toLowerCase())) return "boolean";
  if (/^-?\d+(\.\d+)?$/.test(value)) return "number";
  return "string";
}

export function parseEnvEntries(content: string, prefixes: string[]): ParsedEntry[] {
  return normalizeContent(content)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const idx = line.indexOf("=");
      if (idx < 0) return null;
      const key = line.slice(0, idx).trim();
      const rawValue = line.slice(idx + 1).trim();
      const value = unquote(rawValue);
      return { key, value, inferred: inferType(value) };
    })
    .filter((entry): entry is ParsedEntry => entry !== null && prefixes.some((p) => entry.key.startsWith(p)));
}

function unquote(value: string): string {
  if (value.length >= 2) {
    const first = value[0];
    const last = value[value.length - 1];
    if ((first === '"' || first === "'") && first === last) {
      return value.slice(1, -1);
    }
  }
  return value;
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
  /** Best-effort inferred type, used to pick a zod base type. */
  inferred?: InferredType;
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
      const meta = metadata[key];
      const required = meta?.required ?? true;
      const inferred = meta?.inferred ?? "string";
      let base: string;
      switch (inferred) {
        case "number":
          base = "z.coerce.number()";
          break;
        case "boolean":
          base = "z.coerce.boolean()";
          break;
        default:
          base = "z.string()";
      }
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
