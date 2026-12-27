import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  plugins: [preact()],
  build: {
    outDir: 'dist',
    // Old phones, and Android tablets whose WebView was never updated, can read the pages.
    target: ['chrome74', 'safari13', 'firefox78'],
    emptyOutDir: true,
    // Nothing is inlined, so the content security policy can stay strict.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: { index: page('index.html'), screen: page('screen.html') },
    },
  },
});
