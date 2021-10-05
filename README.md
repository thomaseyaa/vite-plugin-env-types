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
});
```

## License

MIT
