import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock the createNextApiHandler to return a simple JSON response
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: (router: any) => async (req: any, res: any) => {
    res.status(200).json({ ok: true, routerName: router?.name ?? 'unknown' });
  },
}));

// Mock the router used by the handler
vi.mock('@calcom/trpc/server/routers/viewer/featureOptIn/_router', () => ({
  __esModule: true,
  featureOptInRouter: { name: 'featureOptInRouter' },
}));

import { GET as handler } from '../../../../../../app/api/trpc/featureOptIn/[trpc]/route';

describe('App Router characterization test for featureOptIn [trpc] route', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should return 200 and router name via GET', async () => {
    const request = new Request('http://test.com/api/trpc/featureOptIn', { method: 'GET' });
    const response = await handler(request);
    const json = await response.json();
    expect(response.status).toBe(200);
    expect(json).toEqual({ ok: true, routerName: 'featureOptInRouter' });
  });
});
