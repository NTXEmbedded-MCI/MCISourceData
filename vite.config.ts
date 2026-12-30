/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath } from 'node:url'

// The setup wizard lives in src/lib/wizard. `npm run build:nowizard` builds the page without it: every
// import of the folder is pointed at src/lib/wizard-off.ts, which offers the same names doing nothing.
const off = [{ find: /^.*\/wizard$/, replacement: fileURLToPath(new URL('./src/lib/wizard-off.ts', import.meta.url)) }]

// `npm run build` → dist/index.html: one self-contained, minified file (scripts, styles, icons and the
// Inter font all inlined). Copy it to the HMI and open it — no server or internet needed.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [svelte(), viteSingleFile()],
  resolve: { alias: mode === 'nowizard' ? off : [] },
  build: {
    target: 'chrome109',          // the HMI's kiosk Chromium
    minify: true,
    cssMinify: true,
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 4000,
    cssCodeSplit: false,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
}))
