import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = (name) => fileURLToPath(new URL(`./${name}`, import.meta.url));

export default defineConfig({
  base: process.env.VITE_BASE || (process.env.VERCEL ? '/' : '/Apexxsolar/'),
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        home: page('index.html'),
        about: page('about.html'),
        schemes: page('government-schemes.html'),
        things: page('things-to-know.html'),
        contact: page('contact.html'),
        privacy: page('privacy-policy.html'),
      },
    },
  },
});
