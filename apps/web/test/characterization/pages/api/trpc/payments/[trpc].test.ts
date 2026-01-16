import { describe, it, expect, beforeEach, vi, beforeAll } from 'vitest';
import { invokeHandler } from '../../../../utils';

// Mock the createNextApiHandler to return a simple JSON response
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: (router: any) => async (req: any, res: any) => {
    res.status(200).json({ ok: true, routerName: router?.name ?? 'unknown' });
  },
}));

// Mock the router used by the handler
vi.mock('@calcom/trpc/server/routers/viewer/payments/_router', () => ({
  __esModule: true,
  paymentsRouter: { name: 'paymentsRouter' },
}));

let handler: any;

beforeAll(async () => {
  // Dynamically import after mocks are set up
  const mod = await import('../../../../../../pages/api/trpc/payments/[trpc]');
  handler = mod.default;
});

describe('Characterization test for pages/api/trpc/payments/[trpc].ts', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should handle basic GET request', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, routerName: 'paymentsRouter' });
  });
});
