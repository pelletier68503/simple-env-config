import test from 'node:test';
import assert from 'node:assert/strict';

import { ConfigError, defineConfig } from '../src/index.js';

// A helper that keeps each test focused on the schema under examination.
function env(pairs) {
  return { ...pairs };
}

test('reads a string value verbatim', () => {
  const config = defineConfig(
    { NAME: { type: 'string' } },
    env({ NAME: 'hello world' })
  );
  assert.equal(config.NAME, 'hello world');
});

test('parses numbers and rejects non-numeric input', () => {
  const config = defineConfig({ PORT: { type: 'number' } }, env({ PORT: '8080' }));
  assert.equal(config.PORT, 8080);
  assert.equal(typeof config.PORT, 'number');

  assert.throws(
    () => defineConfig({ PORT: { type: 'number' } }, env({ PORT: 'abc' })),
    (err) => err instanceof ConfigError && /expected a number/.test(err.message)
  );
});

test('rejects Infinity as a number', () => {
  assert.throws(
    () => defineConfig({ N: { type: 'number' } }, env({ N: 'Infinity' })),
    (err) => err instanceof ConfigError && /finite/.test(err.message)
  );
});

test('parses the documented boolean spellings', () => {
  for (const token of ['true', 'TRUE', '1', 'yes', 'On']) {
    const config = defineConfig({ FLAG: { type: 'boolean' } }, env({ FLAG: token }));
    assert.equal(config.FLAG, true, `expected ${token} to be true`);
  }
  for (const token of ['false', 'FALSE', '0', 'no', 'Off']) {
    const config = defineConfig({ FLAG: { type: 'boolean' } }, env({ FLAG: token }));
    assert.equal(config.FLAG, false, `expected ${token} to be false`);
  }
});

test('rejects ambiguous boolean spellings', () => {
  assert.throws(
    () => defineConfig({ FLAG: { type: 'boolean' } }, env({ FLAG: 'maybe' })),
    (err) => err instanceof ConfigError && /expected a boolean/.test(err.message)
  );
});

test('throws on a missing required variable', () => {
  assert.throws(
    () => defineConfig({ REQUIRED: { type: 'string' } }, env({})),
    (err) =>
      err instanceof ConfigError &&
      err.message === 'missing required environment variable REQUIRED'
  );
});

test('treats an empty string as absent for defaulting', () => {
  const config = defineConfig(
    { PORT: { type: 'number', default: 3000 } },
    env({ PORT: '' })
  );
  assert.equal(config.PORT, 3000);
});

test('uses the default when the variable is missing', () => {
  const config = defineConfig(
    { PORT: { type: 'number', default: 3000 } },
    env({})
  );
  assert.equal(config.PORT, 3000);
});

test('returns undefined for optional fields without a default', () => {
  const config = defineConfig(
    { OPTIONAL: { type: 'string', required: false } },
    env({})
  );
  assert.equal(config.OPTIONAL, undefined);
  assert.ok(Object.prototype.hasOwnProperty.call(config, 'OPTIONAL'));
});

test('freezes the returned config object', () => {
  const config = defineConfig({ A: { type: 'string' } }, env({ A: 'x' }));
  assert.ok(Object.isFrozen(config));
  assert.throws(() => {
    'use strict';
    config.A = 'y';
  });
});

test('rejects an unknown field type', () => {
  assert.throws(
    () => defineConfig({ X: { type: 'date' } }, env({ X: '2020-01-01' })),
    (err) => err instanceof ConfigError && /unknown field type/.test(err.message)
  );
});

test('rejects a non-object schema', () => {
  assert.throws(
    () => defineConfig(null, env({})),
    (err) => err instanceof ConfigError && /schema must be an object/.test(err.message)
  );
});
