import { describe, it, expect, beforeAll, vi } from 'vitest';

// Mock createNextApiHandler to return a simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: (router: any) => async (req: any, res: any) => {
    res.status(200).json({ ok: true, routerName: router?.name ?? 'unknown' });
  },
}));

// Mock appsRouter
vi.mock('@calcom/trpc/server/routers/viewer/apps/_router', () => ({
  __esModule: true,
  appsRouter: { name: 'appsRouter' },
}));

describe('App Router characterization test for appsRouter trpc', () => {
  let handler: any;

  beforeAll(async () => {
    const mod = await import('../../../../../../app/api/trpc/appsRouter/[trpc]/route');
    handler = mod.GET;
  });

  it('should respond with status 200 and router name', async () => {
    const request = new Request('http://localhost/api/trpc/appsRouter', { method: 'GET' });
    const response = await handler(request);
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json).toEqual({ ok: true, routerName: 'appsRouter' });
  });
});
