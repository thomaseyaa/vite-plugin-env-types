# vite-plugin-env-types

Vite plugin that auto-generates TypeScript declarations from your `.env` files, optionally alongside a runtime [zod](https://zod.dev) schema. Works with Vite 5, 6 and 7.

- Type-only declarations by default, no runtime cost
- Mode-aware: reads `.env`, `.env.local`, `.env.{mode}` and `.env.{mode}.local` the same way Vite does
- Optional zod schema with inferred `string`, `number` and `boolean` coercions
- Hot reload: declarations regenerate when env files change on the dev server

## Install

```bash
npm install -D vite-plugin-env-types
```

## Quick start

```ts
// vite.config.ts
import envTypes from "vite-plugin-env-types";

export default {
  plugins: [envTypes()],
};
```

Given a `.env` file:

```
VITE_API_URL=https://api.example.com
VITE_DEBUG=true
SECRET_KEY=hidden
```

The plugin writes `src/env.d.ts`:

```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string;
  readonly VITE_DEBUG: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

Only keys matching the project's env prefix (`VITE_` by default) are included.

## Options

```ts
envTypes({
  envFile: ".env",              // file name resolved against Vite's envDir
  outputFile: "src/env.d.ts",   // declaration path resolved against config.root
  prefix: "VITE_",              // overrides config.envPrefix when set
  modeAware: false,             // read .env, .env.local, .env.{mode}, .env.{mode}.local
  mode: undefined,              // override config.mode when modeAware is on
  zod: false,                   // emit src/env.schema.ts as well
});
```

### Mode-aware reading

`modeAware: true` makes the plugin read the same set of files as Vite's `loadEnv`, in the same priority order:

1. `.env`
2. `.env.local`
3. `.env.{mode}`
4. `.env.{mode}.local`

Keys present in every file that was actually read are typed as `string`. Keys that only appear in some of them are typed as `string | undefined`, so consumers cannot accidentally rely on a variable that is only defined in one environment.

### Zod schema

`zod: true` emits a runtime schema next to the declaration file. The schema infers basic types from the values it sees:

- numeric values become `z.coerce.number()`
- `true` / `false` become `z.coerce.boolean()`
- everything else stays `z.string()`

```ts
envTypes({ zod: true }); // writes src/env.schema.ts
```

```ts
// src/env.schema.ts (generated)
import { z } from "zod";

export const envSchema = z.object({
  VITE_PORT: z.coerce.number(),
  VITE_DEBUG: z.coerce.boolean(),
  VITE_API: z.string(),
});

export type Env = z.infer<typeof envSchema>;
```

```ts
// src/env.ts
import { envSchema } from "./env.schema";
export const env = envSchema.parse(import.meta.env);
```

Override the output path with `zod: { schemaFile: "env.zod.ts" }`.

## Compatibility

| Vite | Supported |
| ---- | --------- |
| 5.x  | yes |
| 6.x  | yes |
| 7.x  | yes |

The plugin only relies on the `ResolvedConfig` shape that all three majors share, so the same artifact ships against the whole range via the `peerDependencies.vite` entry.

## License

MIT
