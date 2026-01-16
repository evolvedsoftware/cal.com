import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@components': resolve(__dirname, 'components'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    includeSource: ['apps/web/**/*.tsx', 'apps/web/**/*.ts'],
  },
});
