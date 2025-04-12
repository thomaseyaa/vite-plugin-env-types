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

  it("regenerates declaration when env file changes on the dev server", () => {
    writeFileSync(join(workdir, ".env"), "VITE_A=1\n");
    const plugin = createEnvTypesPlugin({ outputFile: "env.d.ts" });

    plugin.configResolved({
      root: workdir,
      mode: "development",
      command: "serve",
    });

    let onChange: ((p: string) => void) | null = null;
    const watcher = {
      add: () => {},
      on: (event: string, handler: (p: string) => void) => {
        if (event === "change") onChange = handler;
      },
    };
    plugin.configureServer?.({ watcher } as never);

    writeFileSync(join(workdir, ".env"), "VITE_A=1\nVITE_B=2\n");
    onChange?.(join(workdir, ".env"));

    const declaration = readFileSync(join(workdir, "env.d.ts"), "utf-8");
    expect(declaration).toContain("readonly VITE_A: string;");
    expect(declaration).toContain("readonly VITE_B: string;");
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
