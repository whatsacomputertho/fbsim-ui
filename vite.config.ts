/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { resolve } from 'path';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [
    dts({
      include: ['src'],
      exclude: ['src/__tests__', 'src/dev.ts', 'src/demo'],
    }),
  ],
  optimizeDeps: {
    exclude: ['@whatsacomputertho/fbsim-core'],
  },
  server: {
    fs: {
      allow: ['.', resolve(__dirname, '../fbsim-core')],
    },
  },
  build: {
    lib: {
      entry: {
        'fbsim-ui': resolve(__dirname, 'src/index.ts'),
        register: resolve(__dirname, 'src/register.ts'),
      },
      formats: ['es', 'cjs'],
    },
    outDir: 'dist',
    sourcemap: true,
  },
  test: {
    globals: true,
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
    // Tests run fbsim-core's Node build, which initializes itself on import (no fetch of the
    // .wasm file), so code written against the web build runs unchanged.
    alias: [
      {
        find: /^@whatsacomputertho\/fbsim-core\/web$/,
        replacement: '@whatsacomputertho/fbsim-core/node',
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/register.ts', 'src/dev.ts', 'src/demo/**'],
    },
  },
});
