/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// The commit Cloudflare Pages builds, so an error report says which release it came from (#105).
process.env.VITE_RELEASE ??= process.env.CF_PAGES_COMMIT_SHA ?? '';

// The glass blur. Where a rule has both `backdrop-filter` and a hand-written `-webkit-` copy after it,
// the CSS minifier keeps only the copy, and Chrome then shows no blur. Without the copy it keeps the
// standard line and adds the prefixed one for older Safari by itself. The dev server does not minify.
const singleBackdropFilter: Plugin = {
  name: 'single-backdrop-filter',
  apply: 'build',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('.css')) return;
    return { code: code.replace(/^[ \t]*-webkit-backdrop-filter:[^;]*;/gm, ''), map: null };
  },
};

export default defineConfig({
  plugins: [react(), singleBackdropFilter],
  build: {
    // Fonts always ship as files: the CSP allows fonts only from the site itself (font-src 'self'),
    // so a small font inlined as a data: URI would be blocked. Other small files still inline.
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts', 'supabase/functions/**/*.test.ts'],
  },
});
