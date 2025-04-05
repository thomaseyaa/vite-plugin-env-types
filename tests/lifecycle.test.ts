import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createEnvTypesPlugin } from "../src/index";

let workdir: string;

beforeEach(() => {
  workdir = mkdtempSync(join(tmpdir(), "vpet-"));
});

afterEach(() => {
  rmSync(workdir, { recursive: true, force: true });
});

describe("plugin lifecycle (Vite 5 shape)", () => {
  it("generates declaration on configResolved when .env exists", () => {
    writeFileSync(join(workdir, ".env"), "VITE_API_URL=http://localhost\nVITE_DEBUG=1\n");
    const plugin = createEnvTypesPlugin({ outputFile: "env.d.ts" });

    plugin.configResolved({
      root: workdir,
      mode: "development",
      command: "serve",
    });

    const declaration = readFileSync(join(workdir, "env.d.ts"), "utf-8");
    expect(declaration).toContain("readonly VITE_API_URL: string;");
    expect(declaration).toContain("readonly VITE_DEBUG: string;");
  });

  it("skips generation when .env is missing", () => {
    const plugin = createEnvTypesPlugin({ outputFile: "env.d.ts" });

    plugin.configResolved({
      root: workdir,
      mode: "development",
      command: "serve",
    });

    expect(existsSync(join(workdir, "env.d.ts"))).toBe(false);
  });

  it("respects envPrefix from resolved config", () => {
    writeFileSync(join(workdir, ".env"), "PUBLIC_X=1\nVITE_Y=2\n");
    const plugin = createEnvTypesPlugin({ outputFile: "env.d.ts" });

    plugin.configResolved({
      root: workdir,
      mode: "development",
      command: "serve",
      envPrefix: "PUBLIC_",
    });

    const declaration = readFileSync(join(workdir, "env.d.ts"), "utf-8");
    expect(declaration).toContain("readonly PUBLIC_X: string;");
    expect(declaration).not.toContain("VITE_Y");
  });

  it("supports envPrefix as an array (Vite 6 normalization)", () => {
    writeFileSync(join(workdir, ".env"), "PUBLIC_X=1\nVITE_Y=2\nNUXT_Z=3\n");
    const plugin = createEnvTypesPlugin({ outputFile: "env.d.ts" });

    plugin.configResolved({
      root: workdir,
      mode: "development",
      command: "serve",
      envPrefix: ["PUBLIC_", "VITE_"],
    });

    const declaration = readFileSync(join(workdir, "env.d.ts"), "utf-8");
    expect(declaration).toContain("readonly PUBLIC_X: string;");
    expect(declaration).toContain("readonly VITE_Y: string;");
    expect(declaration).not.toContain("NUXT_Z");
  });
});
