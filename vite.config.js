import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: 'recursos',
  server: {
    port: 5173,
    open: true,
  },
  build: {
    target: 'esnext',
  },
});
