import { readFileSync, writeFileSync } from "fs";
import { EnvTypesOptions, generateTypeDeclaration, parseEnvKeys } from "./core";
import { createEnvTypesPlugin, EnvTypesPlugin } from "./vite";

export {
  EnvTypesOptions,
  ZodEmissionOptions,
  KeyMetadata,
  InferredType,
  ParsedEntry,
  parseEnvKeys,
  parseEnvKeysForPrefixes,
  parseEnvEntries,
  inferType,
  generateTypeDeclaration,
  generateZodSchema,
} from "./core";

export {
  ResolvedViteConfigLike,
  EnvTypesPlugin,
  createEnvTypesPlugin,
  detectViteMajor,
  resolvePrefixList,
  resolveEnvDir,
  resolveEnvFiles,
  aggregateEnvKeys,
} from "./vite";

/**
 * Convenience helper that reads an env file, parses VITE_ keys and writes
 * the declaration file in one call. Kept for direct script usage outside
 * of the Vite lifecycle.
 */
export function generateFromFile(envPath: string, outputPath: string, prefix: string = "VITE_"): string {
  const content = readFileSync(envPath, "utf-8");
  const keys = parseEnvKeys(content, prefix);
  const declaration = generateTypeDeclaration(keys);
  writeFileSync(outputPath, declaration, "utf-8");
  return declaration;
}

export default function envTypesPlugin(options: EnvTypesOptions = {}): EnvTypesPlugin {
  return createEnvTypesPlugin(options);
}
