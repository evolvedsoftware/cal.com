import { describe, it, expect, vi, beforeAll } from 'vitest';
import { invokeHandler } from '../../../../../utils';


// Mock the createNextApiHandler to return a simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  createNextApiHandler: vi.fn(() => {
    return (req: any, res: any) => {
      res.status(200).json({ mock: true });
    };
  }),
}));

// Mock the oooRouter (content not used)
vi.mock('@calcom/trpc/server/routers/viewer/ooo/_router', () => ({
  oooRouter: {},
}));

describe('Characterization test for pages/api/trpc/ooo/[trpc].ts', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    if (isAppRouter) {
      // @ts-ignore
      const mod = await import('../../../../../../app/api/trpc/ooo/[trpc]/route');
      // Wrap the GET/POST handler to match invokeHandler signature
      const routeHandler = mod.GET || mod.POST;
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
      const mod = await import('../../../../../../pages/api/trpc/ooo/[trpc]');
      // The original handler follows Next.js API signature (req,res)
      handler = mod.default;
    }
  });

  it('should return mocked response', async () => {
    const res = await invokeHandler(handler, {
      type: 'app',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ mock: true });
  });
});
