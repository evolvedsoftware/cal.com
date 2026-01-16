import { describe, it, expect, vi, beforeAll } from 'vitest';
import { invokeHandler } from '../../../../utils';

// Mock the createNextApiHandler to return a simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  createNextApiHandler: vi.fn(() => {
    return (req: any, res: any) => {
      res.status(200).json({ mock: true });
    };
  }),
}));

// Mock the attributeSyncRouter (content not used)
vi.mock('@calcom/trpc/server/routers/viewer/attribute-sync/_router', () => ({
  attributeSyncRouter: {},
}));

describe('Characterization test for pages/api/trpc/attributeSync/[trpc].ts', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    if (isAppRouter) {
      // @ts-ignore
      const mod = await import('../../../../../../app/api/trpc/attributeSync/[trpc]/route');
      const routeHandler = mod.GET || mod.POST;
      // Wrap route handler to match invokeHandler signature
      handler = async (req: any, res: any) => {
        const request = new Request('http://example.com', {
          method: req.method,
          headers: req.headers,
        });
        const response = await routeHandler(request);
        const data = await response.json();
        res.status(response.status).json(data);
      };
    } else {
      // @ts-ignore
      const mod = await import('../../../../../../pages/api/trpc/attributeSync/[trpc]');
      handler = mod.default;
    }
  });

  it('should return mocked response', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ mock: true });
  });
});
