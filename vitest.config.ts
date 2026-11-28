import { transform } from '@swc/core';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

function swcDecorators(): Plugin {
  return {
    name: 'swc-decorators',
    enforce: 'pre',
    async transform(code, id) {
      if (!id.endsWith('.ts') || id.includes('/node_modules/')) return;

      const result = await transform(code, {
        filename: id,
        jsc: {
          parser: {
            syntax: 'typescript',
            decorators: true,
          },
          target: 'es2022',
          transform: {
            legacyDecorator: true,
            decoratorMetadata: true,
          },
        },
        module: {
          type: 'es6',
        },
        sourceMaps: true,
      });

      return {
        code: result.code,
        map: result.map ?? null,
      };
    },
  };
}

export default defineConfig({
  plugins: [swcDecorators()],
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['**/main.ts'],
    },
  },
});
