import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createServer, loadEnv } from "vite";
import envTypesPlugin from "../src/index";

let workdir: string;

beforeEach(() => {
  workdir = mkdtempSync(join(tmpdir(), "vpet-e2e-"));
  writeFileSync(join(workdir, "index.html"), "<!doctype html><html><body></body></html>");
});

afterEach(() => {
  rmSync(workdir, { recursive: true, force: true });
});

describe("end-to-end: createServer", () => {
  it("emits env.d.ts when a Vite dev server is created", async () => {
    writeFileSync(join(workdir, ".env"), "VITE_API_URL=https://api.example.com\nVITE_PORT=3000\n");

    const server = await createServer({
      root: workdir,
      logLevel: "silent",
      plugins: [envTypesPlugin({ outputFile: "env.d.ts" })],
      server: { middlewareMode: true },
      configFile: false,
    });

    try {
      const declaration = readFileSync(join(workdir, "env.d.ts"), "utf-8");
      expect(declaration).toContain("readonly VITE_API_URL: string;");
      expect(declaration).toContain("readonly VITE_PORT: string;");
    } finally {
      await server.close();
    }
  });

  it("declaration covers every key Vite loadEnv exposes", async () => {
    writeFileSync(join(workdir, ".env"), "VITE_A=1\nVITE_B=2\nSECRET_C=3\n");

    const server = await createServer({
      root: workdir,
      logLevel: "silent",
      plugins: [envTypesPlugin({ outputFile: "env.d.ts" })],
      server: { middlewareMode: true },
      configFile: false,
    });

    try {
      const declaration = readFileSync(join(workdir, "env.d.ts"), "utf-8");
      const exposed = loadEnv("development", workdir, "VITE_");
      for (const key of Object.keys(exposed)) {
        expect(declaration).toContain(`readonly ${key}:`);
      }
      // Non VITE_ keys should not leak into the declaration.
      expect(declaration).not.toContain("SECRET_C");
    } finally {
      await server.close();
    }
  });
});
