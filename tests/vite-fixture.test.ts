import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { loadEnv } from "vite";
import envTypesPlugin from "../src/index";

let workdir: string;

beforeEach(() => {
  workdir = mkdtempSync(join(tmpdir(), "vpet-fix-"));
});

afterEach(() => {
  rmSync(workdir, { recursive: true, force: true });
});

describe("Vite plugin shape", () => {
  it("exposes a Vite-compatible plugin object", () => {
    const plugin = envTypesPlugin();
    expect(plugin.name).toBe("vite-plugin-env-types");
    expect(typeof plugin.configResolved).toBe("function");
  });

  it("plugin object satisfies the minimal Vite 7 Plugin shape", () => {
    const plugin = envTypesPlugin();
    // We assert on the duck-typed surface that Vite 7 introspects, without
    // depending on the full `Plugin` type which changes between majors.
    expect(plugin).toMatchObject({
      name: expect.any(String),
      configResolved: expect.any(Function),
    });
  });

  it("loadEnv keys match what the plugin emits", () => {
    writeFileSync(join(workdir, ".env"), "VITE_API=https://api.example.com\nSECRET=hidden\n");
    const envFromVite = loadEnv("development", workdir, "VITE_");
    expect(envFromVite.VITE_API).toBe("https://api.example.com");

    const plugin = envTypesPlugin({ outputFile: "env.d.ts" });
    plugin.configResolved({
      root: workdir,
      mode: "development",
      command: "serve",
    });

    const decl = readFileSync(join(workdir, "env.d.ts"), "utf-8");
    for (const key of Object.keys(envFromVite)) {
      expect(decl).toContain(`readonly ${key}: string;`);
    }
  });
});
