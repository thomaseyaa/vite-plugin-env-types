# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.0.0

- End-to-end coverage against Vite's `createServer` and `build`
- Stable public API around `EnvTypesOptions`, `ZodEmissionOptions` and
  `createEnvTypesPlugin`
- Documentation refresh and CI workflow

## 0.6.0

- Inferred zod schema with `z.coerce.number()` / `z.coerce.boolean()` for
  numeric and boolean-looking env values
- `parseEnvEntries` and `inferType` helpers exposed for downstream tooling
- Schema file path configurable via `zod: { schemaFile: ... }`

## 0.5.0

- Vite 7 compatibility (peer range widened to `>=5 <8`)
- Idempotent declaration writes — no write when content is unchanged
- In-memory cache between plugin hook invocations

## 0.4.0

- `modeAware` option: read `.env`, `.env.local`, `.env.{mode}` and
  `.env.{mode}.local` in Vite's priority order
- Keys only present in some env layers are typed as `string | undefined`
- Dev server watcher reacts to env file `add` events, not only `change`

## 0.3.0

- Vite 6 compatibility (peer range widened to `>=5 <7`)
- `envPrefix` from the resolved config can now be a string or string array
- Plugin split into a core module and a Vite adapter for testability

## 0.2.0

- Resumed development; `ResolvedConfig`-shaped `configResolved` handler
- Detection of installed Vite major via `detectViteMajor`
- Switched build pipeline to `tsup`, test runner to `vitest`
