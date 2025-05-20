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
  envFile: ".env.local",        // default: ".env"
  outputFile: "src/env.d.ts",   // default: "src/env.d.ts"
  prefix: "NEXT_PUBLIC_",       // default: "VITE_"
  modeAware: true,              // default: false — read .env, .env.local, .env.{mode}
  mode: "production",           // optional — force a specific mode
});
```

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

## License

MIT
