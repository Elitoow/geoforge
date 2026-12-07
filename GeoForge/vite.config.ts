import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.GEOFORGE_BASE ?? '/',
  server: { host: '127.0.0.1', strictPort: true },
  preview: { host: '127.0.0.1', strictPort: true },
});
