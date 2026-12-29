import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import library from './scripts/site.ts';

// BASE_PATH is the folder that the site is in, such as /rosettab/ on GitHub Pages.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), tailwindcss(), library()],
  server: { host: '127.0.0.1', port: 3300 },
  preview: { host: '127.0.0.1', port: 3301 },
  test: { globals: true, include: ['tests/**/*.test.{ts,tsx}'] },
});
