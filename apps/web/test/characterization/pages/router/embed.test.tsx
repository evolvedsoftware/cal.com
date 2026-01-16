import { describe, it, expect, vi, beforeAll } from 'vitest';

// Mock dependencies for App Router implementation
vi.mock('@calcom/features/routing-forms/lib/getRoutedUrl', () => ({
  __esModule: true,
  getRoutedUrl: vi.fn().mockResolvedValue({ props: { mocked: true } }),
  hasEmbedPath: vi.fn().mockReturnValue(false),
}));
vi.mock('isbot', () => ({ __esModule: true, isbot: vi.fn().mockReturnValue(false) }));
vi.mock('@calcom/lib/logger', () => ({
  __esModule: true,
  default: { getSubLogger: () => ({ info: () => {} }) },
}));
// Mock getServerSideProps used by embed.tsx
vi.mock('../../../../server/lib/router/getServerSideProps', () => ({
  __esModule: true,
  getServerSideProps: vi.fn().mockResolvedValue({ props: { mocked: true } }),
}));

// Mock the page component that embed re-exports (used by legacy pages router)
vi.mock('../../../../pages/router/index', () => ({
  __esModule: true,
  default: () => null,
}));

describe('Characterization test for pages/router/embed.tsx', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    if (isAppRouter) {
      const mod = await import('../../../../app/router/route');
      handler = mod.GET; // use GET handler for test
    } else {
      const mod = await import('../../../../pages/router/embed');
      handler = mod.default || mod.handler;
    }
  });

  it('should handle basic request via invokeHandler', async () => {
    let resStatus: number | undefined;
    let resBody: any;
    if (isAppRouter) {
      // Create a real Request object for App Router handler
      const request = new Request('http://example.com', {
        method: 'GET',
        headers: { 'user-agent': 'test-agent' },
      });
      const response = await handler(request);
      resStatus = response.status;
      try {
        resBody = await response.json();
      } catch {
        resBody = undefined;
      }
    } else {
      const result = await (await import('../../../../test/utils')).invokeHandler(handler, {
        type: 'pages',
        method: 'GET',
        query: {},
        body: {},
      });
      resStatus = result.status;
      resBody = result.body;
    }
    expect(resStatus).toBeDefined();
    expect(resBody).toEqual({ mocked: true });
  });
});
