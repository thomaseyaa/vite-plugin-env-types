import { describe, it, expect } from "vitest";
import { parseEnvKeys, generateTypeDeclaration, detectViteMajor } from "../src/index";

describe("parseEnvKeys", () => {
  it("extracts VITE_ prefixed keys", () => {
    const content = "VITE_API_URL=http://localhost\nVITE_DEBUG=true\nSECRET=hidden";
    expect(parseEnvKeys(content)).toEqual(["VITE_API_URL", "VITE_DEBUG"]);
  });

  it("ignores comments", () => {
    const content = "# comment\nVITE_API_URL=http://localhost";
    expect(parseEnvKeys(content)).toEqual(["VITE_API_URL"]);
  });

  it("ignores empty lines", () => {
    const content = "VITE_A=1\n\n\nVITE_B=2";
    expect(parseEnvKeys(content)).toEqual(["VITE_A", "VITE_B"]);
  });

  it("supports custom prefix", () => {
    const content = "NEXT_PUBLIC_API=http://localhost\nVITE_X=1";
    expect(parseEnvKeys(content, "NEXT_PUBLIC_")).toEqual(["NEXT_PUBLIC_API"]);
  });

  it("returns empty array when no matching keys", () => {
    const content = "SECRET=hidden\nDB_URL=postgres://";
    expect(parseEnvKeys(content)).toEqual([]);
  });

  it("strips a leading UTF-8 BOM before matching", () => {
    const content = "﻿VITE_A=1\nVITE_B=2";
    expect(parseEnvKeys(content)).toEqual(["VITE_A", "VITE_B"]);
  });

  it("normalizes CRLF line endings", () => {
    const content = "VITE_A=1\r\nVITE_B=2\r\n";
    expect(parseEnvKeys(content)).toEqual(["VITE_A", "VITE_B"]);
  });
});

describe("generateTypeDeclaration", () => {
  it("generates valid TypeScript declaration", () => {
    const result = generateTypeDeclaration(["VITE_API_URL", "VITE_DEBUG"]);
    expect(result).toContain("readonly VITE_API_URL: string;");
    expect(result).toContain("readonly VITE_DEBUG: string;");
    expect(result).toContain("interface ImportMetaEnv");
    expect(result).toContain("interface ImportMeta");
  });

  it("handles empty keys", () => {
    const result = generateTypeDeclaration([]);
    expect(result).toContain("No VITE_ variables found");
  });
});

describe("detectViteMajor", () => {
  it("returns the installed vite major", () => {
    const major = detectViteMajor();
    expect(major).toBeTypeOf("number");
    expect(major).toBeGreaterThanOrEqual(5);
  });

  it("returns null when vite cannot be resolved", () => {
    const major = detectViteMajor("/nonexistent-path-for-vite-detection");
    expect(major).toBeNull();
  });
});
