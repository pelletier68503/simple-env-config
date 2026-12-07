/**
 * Core implementation for reading environment variables into typed values.
 *
 * Design decisions worth calling out:
 *
 * 1. Required variables are validated eagerly at config-definition time by
 *    calling `defineConfig(...)` with the environment object. This fails fast
 *    and keeps the returned config object a plain, immutable snapshot rather
 *    than a lazy proxy that could throw at an unexpected call site.
 *
 * 2. Every parser receives the raw string. Parsers return the final typed
 *    value or throw `ConfigError`. We do not attempt to coerce errors into
 *    fallback values: a malformed value is a configuration bug and should be
 *    loud.
 *
 * 3. Booleans accept a deliberately small, documented set of spellings
 *    ("true"/"false", "1"/"0", "yes"/"no", "on"/"off", case-insensitive).
 *    Anything else is an error. Being permissive here is how you end up with
 *    `Boolean("false") === true` style bugs in production.
 *
 * 4. Numbers use `Number()` and reject empty strings and `NaN`. We do not
 *    accept `Infinity` because it is almost never what an operator meant and
 *    it silently poisons arithmetic downstream.
 */

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

const TRUE_TOKENS = new Set(['true', '1', 'yes', 'on']);
const FALSE_TOKENS = new Set(['false', '0', 'no', 'off']);

function parseString(raw) {
  return raw;
}

function parseNumber(raw) {
  if (raw.trim() === '') {
    throw new ConfigError('expected a number but the value is empty');
  }
  const value = Number(raw);
  if (Number.isNaN(value)) {
    throw new ConfigError(`expected a number but got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(value)) {
    throw new ConfigError(`expected a finite number but got ${JSON.stringify(raw)}`);
  }
  return value;
}

function parseBoolean(raw) {
  const normalised = raw.trim().toLowerCase();
  if (TRUE_TOKENS.has(normalised)) {
    return true;
  }
  if (FALSE_TOKENS.has(normalised)) {
    return false;
  }
  throw new ConfigError(
    `expected a boolean but got ${JSON.stringify(raw)}; ` +
      'accepted values are true/false, 1/0, yes/no, on/off'
  );
}

/**
 * Built-in parsers keyed by the type name accepted in a field spec.
 * Exposed only through `defineConfig`; not part of the public API.
 */
const PARSERS = {
  string: parseString,
  number: parseNumber,
  boolean: parseBoolean,
};

function parseWith(kind, raw) {
  const parser = PARSERS[kind];
  if (!parser) {
    throw new ConfigError(`unknown field type ${JSON.stringify(kind)}`);
  }
  return parser(raw);
}

/**
 * Build a typed config object from a schema and an environment source.
 *
 * @param {Record<string, {type: string, required?: boolean, default?: unknown}>} schema
 *   Field definitions. `type` must be one of "string", "number", "boolean".
 *   `required` defaults to true. `default` is only consulted when the variable
 *   is absent; a present-but-empty value is treated as absent for the purpose
 *   of applying defaults, which matches how shells export `FOO=`.
 * @param {Record<string, string | undefined>} [env]
 *   Environment source. Defaults to `process.env`.
 * @returns {Record<string, unknown>} A frozen plain object of parsed values.
 * @throws {ConfigError} On missing required variables or unparsable values.
 */
export function defineConfig(schema, env = process.env) {
  if (schema === null || typeof schema !== 'object') {
    throw new ConfigError('schema must be an object');
  }
  if (env === null || typeof env !== 'object') {
    throw new ConfigError('env must be an object');
  }

  const result = {};

  for (const [name, spec] of Object.entries(schema)) {
    if (spec === null || typeof spec !== 'object') {
      throw new ConfigError(`field ${JSON.stringify(name)} must be an object`);
    }
    const { type, required = true, default: fallback } = spec;
    const hasFallback = Object.prototype.hasOwnProperty.call(spec, 'default');

    const raw = env[name];
    const isAbsent = raw === undefined || raw === '';

    if (isAbsent) {
      if (hasFallback) {
        // A default is a typed value already, so it is returned as-is rather
        // than being round-tripped through the parser. This lets callers use
        // e.g. `default: 3000` without worrying about string formatting.
        result[name] = fallback;
        continue;
      }
      if (required) {
        throw new ConfigError(`missing required environment variable ${name}`);
      }
      result[name] = undefined;
      continue;
    }

    result[name] = parseWith(type, raw);
  }

  return Object.freeze(result);
}
