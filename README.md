# vite-plugin-env-types

Vite plugin that auto-generates TypeScript type declarations from your `.env` files. Get autocomplete for `import.meta.env` without manual typing.

## Install

```bash
npm install -D vite-plugin-env-types
```

## Setup

```ts
// vite.config.ts
import envTypes from "vite-plugin-env-types";

export default {
  plugins: [envTypes()],
};
```

That's it. The plugin reads your `.env` file and generates `src/env.d.ts` automatically.

## What It Does

Given a `.env` file:

```
VITE_API_URL=https://api.example.com
VITE_DEBUG=true
SECRET_KEY=hidden
```

It generates `src/env.d.ts`:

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

Only `VITE_` prefixed variables are included (Vite's default behavior).

## Options

```ts
envTypes({
  envFile: ".env.local",        // default: ".env" — resolved relative to envDir
  outputFile: "src/env.d.ts",   // default: "src/env.d.ts" — resolved relative to config.root
  prefix: "NEXT_PUBLIC_",       // default: read from config.envPrefix or "VITE_"
  modeAware: true,              // default: false — read .env, .env.local, .env.{mode}
  mode: "production",           // optional — force a specific mode
});
```

`envFile` is resolved against Vite's `envDir` (which defaults to the project root).
`outputFile` is resolved against `config.root`, the Vite project root, so the
default `src/env.d.ts` lands in `<root>/src/env.d.ts`.

### Mode-aware mode

When `modeAware` is `true` the plugin reads the same set of files as
`loadEnv` from Vite, in the same priority order:

1. `.env`
2. `.env.local`
3. `.env.{mode}`
4. `.env.{mode}.local`

Keys that are present in every file that gets read are typed as `string`.
Keys that only appear in some of them are typed as `string | undefined`,
so consumers cannot accidentally rely on a variable that is only defined
in one environment.

### Zod schema

When you pass `zod: true` the plugin emits a runtime schema next to the
declaration file. The schema infers basic types from the values it sees:

- numeric values become `z.coerce.number()`
- `true` / `false` become `z.coerce.boolean()`
- everything else stays `z.string()`

```ts
import envTypes from "vite-plugin-env-types";

export default {
  plugins: [
    envTypes({
      zod: true, // writes src/env.schema.ts
    }),
  ],
};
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

You can then parse `import.meta.env` at boot time:

```ts
import { envSchema } from "./env.schema";
const env = envSchema.parse(import.meta.env);
```

You can override the output path with `zod: { schemaFile: "env.zod.ts" }`.

## License

MIT
