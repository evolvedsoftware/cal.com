import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@components': resolve(__dirname, 'apps/web/components'),
      '~': resolve(__dirname, 'apps/web/modules'),
      '@lib': resolve(__dirname, 'apps/web/lib'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    includeSource: ['apps/web/**/*.tsx', 'apps/web/**/*.ts'],
    coverage: {
      enabled: true,
      reporter: ['json-summary', 'text'],
    },
  },
});
