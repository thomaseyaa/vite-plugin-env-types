import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createEnvTypesPlugin, resolveEnvFiles } from "../src/index";

let workdir: string;

beforeEach(() => {
  workdir = mkdtempSync(join(tmpdir(), "vpet-mode-"));
});

afterEach(() => {
  rmSync(workdir, { recursive: true, force: true });
});

describe("resolveEnvFiles", () => {
  it("returns a single file when modeAware is off", () => {
    const files = resolveEnvFiles({}, { root: workdir });
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/\.env$/);
  });

  it("returns the Vite priority order when modeAware is on", () => {
    const files = resolveEnvFiles(
      { modeAware: true },
      { root: workdir, mode: "production" }
    );
    expect(files.map((f) => f.split("/").pop())).toEqual([
      ".env",
      ".env.local",
      ".env.production",
      ".env.production.local",
    ]);
  });

  it("forces the configured mode when options.mode is set", () => {
    const files = resolveEnvFiles(
      { modeAware: true, mode: "staging" },
      { root: workdir, mode: "production" }
    );
    expect(files.some((f) => f.endsWith(".env.staging"))).toBe(true);
    expect(files.some((f) => f.endsWith(".env.production"))).toBe(false);
  });
});

describe("layered env file merging", () => {
  it("merges keys across .env, .env.local and .env.{mode}", () => {
    writeFileSync(join(workdir, ".env"), "VITE_A=base\nVITE_B=base\n");
    writeFileSync(join(workdir, ".env.local"), "VITE_C=local\n");
    writeFileSync(join(workdir, ".env.production"), "VITE_D=prod\n");

    const plugin = createEnvTypesPlugin({ outputFile: "env.d.ts", modeAware: true });
    plugin.configResolved({
      root: workdir,
      mode: "production",
      command: "build",
    });

    const decl = readFileSync(join(workdir, "env.d.ts"), "utf-8");
    expect(decl).toContain("readonly VITE_A: string;");
    expect(decl).toContain("readonly VITE_B: string;");
    expect(decl).toContain("readonly VITE_C: string;");
    expect(decl).toContain("readonly VITE_D: string;");
  });

  it("does not duplicate keys when the same key appears in several files", () => {
    writeFileSync(join(workdir, ".env"), "VITE_A=base\n");
    writeFileSync(join(workdir, ".env.local"), "VITE_A=overridden\n");

    const plugin = createEnvTypesPlugin({ outputFile: "env.d.ts", modeAware: true });
    plugin.configResolved({ root: workdir, mode: "development", command: "serve" });

    const decl = readFileSync(join(workdir, "env.d.ts"), "utf-8");
    const occurrences = (decl.match(/readonly VITE_A: string;/g) ?? []).length;
    expect(occurrences).toBe(1);
  });
});
