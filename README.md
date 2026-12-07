# simple-env-config

Read environment variables into typed config values, with required fields, defaults, and a small, predictable set of boolean spellings.

```js
import { defineConfig } from 'simple-env-config';

const config = defineConfig(
  {
    DATABASE_URL: { type: 'string', required: false },
    PORT: { type: 'number', default: 3000 },
    DEBUG: { type: 'boolean', default: false },
    LOG_LEVEL: { type: 'string', required: false },
  },
  {}
);

console.log(config.PORT); // 3000 when PORT is unset
console.log(config.DEBUG); // false when DEBUG is unset
```

The same call works in tests by passing an explicit environment object instead of relying on `process.env`:

```js
const config = defineConfig(
  { PORT: { type: 'number' } },
  { PORT: '8080' }
);
// config.PORT === 8080
```

## Why this exists

`process.env` gives you strings, and every project ends up writing the same ad-hoc parsing code: `parseInt`, a truthy check that quietly turns `"false"` into `true`, a `||` default that swallows legitimate empty strings. This library centralises that parsing behind a schema so the shape of your config is visible in one place and failures happen at startup rather than deep inside a request handler.

The trade-off is strictness. There is no coercion of arbitrary strings, no custom parser registry, and no lazy evaluation. If you need to parse a duration or a URL you should parse it yourself after `defineConfig` returns. That keeps the surface small and the failure modes obvious.

## Behaviour worth knowing

- `defineConfig(schema, env = process.env)` returns a frozen plain object. Assigning to it throws in strict mode.
- A field is required unless you pass `required: false` or a `default`.
- A variable that is present but set to the empty string is treated as absent. This matches how shells export `FOO=`, and it means `FOO=` will trigger the default rather than producing an empty value.
- Booleans accept only `true`/`false`, `1`/`0`, `yes`/`no`, and `on`/`off`, case-insensitively. Anything else throws a `ConfigError`.
- Numbers must parse to a finite value. `Infinity` and `NaN` are rejected.
- A `default` is returned as given, not re-parsed, so you can write `default: 3000` rather than `default: '3000'`.

## API

### `defineConfig(schema, env?)`

`schema` is an object whose keys are environment variable names and whose values are field specs:

- `type`: `'string'`, `'number'`, or `'boolean'`. Required.
- `required`: boolean, defaults to `true`.
- `default`: any value. When present, the field is optional and this value is used if the variable is absent or empty.

`env` defaults to `process.env`. Passing an explicit object is the supported way to test config definitions.

### `ConfigError`

Thrown for a missing required variable, an unparsable value, an unknown field type, or a malformed schema. It extends `Error` and has `name === 'ConfigError'`.
