import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createEnvTypesPlugin, generateZodSchema, inferType, parseEnvEntries } from "../src/index";

let workdir: string;

beforeEach(() => {
  workdir = mkdtempSync(join(tmpdir(), "vpet-zod-"));
});

afterEach(() => {
  rmSync(workdir, { recursive: true, force: true });
});

describe("inferType", () => {
  it("returns number for integer values", () => {
    expect(inferType("42")).toBe("number");
    expect(inferType("-17")).toBe("number");
    expect(inferType("3.14")).toBe("number");
  });

  it("returns boolean for true/false (case insensitive)", () => {
    expect(inferType("true")).toBe("boolean");
    expect(inferType("false")).toBe("boolean");
    expect(inferType("TRUE")).toBe("boolean");
  });

  it("falls back to string for free text", () => {
    expect(inferType("hello")).toBe("string");
    expect(inferType("https://example.com")).toBe("string");
    expect(inferType("")).toBe("string");
  });
});

describe("parseEnvEntries", () => {
  it("returns key, value and inferred type for each entry", () => {
    const entries = parseEnvEntries("VITE_PORT=3000\nVITE_DEBUG=true\nVITE_API=hello", ["VITE_"]);
    expect(entries).toEqual([
      { key: "VITE_PORT", value: "3000", inferred: "number" },
      { key: "VITE_DEBUG", value: "true", inferred: "boolean" },
      { key: "VITE_API", value: "hello", inferred: "string" },
    ]);
  });

  it("unquotes quoted values", () => {
    const entries = parseEnvEntries('VITE_A="hello"\nVITE_B=\'world\'\n', ["VITE_"]);
    expect(entries[0].value).toBe("hello");
    expect(entries[1].value).toBe("world");
  });
});

describe("generateZodSchema", () => {
  it("emits z.string by default", () => {
    const schema = generateZodSchema(["VITE_API"]);
    expect(schema).toContain("VITE_API: z.string()");
  });

  it("uses z.coerce.number when inferred as number", () => {
    const schema = generateZodSchema(["VITE_PORT"], {
      VITE_PORT: { required: true, inferred: "number" },
    });
    expect(schema).toContain("VITE_PORT: z.coerce.number()");
  });

  it("uses z.coerce.boolean when inferred as boolean", () => {
    const schema = generateZodSchema(["VITE_DEBUG"], {
      VITE_DEBUG: { required: true, inferred: "boolean" },
    });
    expect(schema).toContain("VITE_DEBUG: z.coerce.boolean()");
  });

  it("marks optional keys with .optional()", () => {
    const schema = generateZodSchema(["VITE_API"], {
      VITE_API: { required: false, inferred: "string" },
    });
    expect(schema).toContain("VITE_API: z.string().optional()");
  });
});

describe("plugin zod emission", () => {
  it("writes env.schema.ts when zod option is enabled", () => {
    writeFileSync(join(workdir, ".env"), "VITE_PORT=3000\nVITE_API=hello\nVITE_DEBUG=true\n");
    const plugin = createEnvTypesPlugin({
      outputFile: "env.d.ts",
      zod: true,
    });
    plugin.configResolved({ root: workdir, mode: "development", command: "serve" });

    const schemaPath = join(workdir, "src/env.schema.ts");
    expect(existsSync(schemaPath)).toBe(true);
    const schema = readFileSync(schemaPath, "utf-8");
    expect(schema).toContain("VITE_PORT: z.coerce.number()");
    expect(schema).toContain("VITE_API: z.string()");
    expect(schema).toContain("VITE_DEBUG: z.coerce.boolean()");
  });

  it("respects a custom schemaFile path", () => {
    writeFileSync(join(workdir, ".env"), "VITE_A=1\n");
    const plugin = createEnvTypesPlugin({
      outputFile: "env.d.ts",
      zod: { schemaFile: "env.zod.ts" },
    });
    plugin.configResolved({ root: workdir, mode: "development", command: "serve" });

    expect(existsSync(join(workdir, "env.zod.ts"))).toBe(true);
  });

  it("does not write a schema file when zod option is off", () => {
    writeFileSync(join(workdir, ".env"), "VITE_A=1\n");
    const plugin = createEnvTypesPlugin({ outputFile: "env.d.ts" });
    plugin.configResolved({ root: workdir, mode: "development", command: "serve" });

    expect(existsSync(join(workdir, "src/env.schema.ts"))).toBe(false);
  });
});
