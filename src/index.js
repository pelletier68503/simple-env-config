/**
 * Public entry point for simple-env-config.
 *
 * Everything a consumer needs is re-exported from here so that the package
 * has a single, stable import surface. Keeping the barrel file tiny also
 * means the internal module layout can change without breaking callers.
 */
export { ConfigError, defineConfig } from './core.js';
