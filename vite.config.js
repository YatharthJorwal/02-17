import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // An inline (empty) PostCSS config stops Vite from searching parent folders for one:
  // a stray postcss.config.mjs in the home directory otherwise breaks the build.
  css: { postcss: {} },
});
