import { defineConfig } from 'vitest/config';
import viteConfig from './vite.config';
export default defineConfig({
  ...viteConfig,
  test: {
    ...viteConfig.test,
    coverage: {
      enabled: true,
      include: [
        'apps/web/pages/api/auth/**/*.ts',
        'apps/web/pages/api/trpc/insights/**/*.ts',
        'apps/web/app/api/trpc/insights/**/*.ts',
      ],
    },
  },
});
