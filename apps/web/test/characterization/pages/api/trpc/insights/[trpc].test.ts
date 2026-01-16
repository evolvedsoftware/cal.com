import { describe, it, expect, beforeAll, vi } from 'vitest';
import { invokeHandler } from '../../../../utils';

// Mock createNextApiHandler to return a simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn(() => async (req: any, res: any) => {
    res.status(200).json({ ok: true, method: req.method });
  }),
}));

// Mock the insights router (content not needed for this test)
vi.mock('@calcom/trpc/server/routers/viewer/insights/_router', () => ({
  __esModule: true,
  insightsRouter: {},
}));

describe('Characterization test for pages/api/trpc/insights/[trpc].ts', () => {
  let handler: any;

  beforeAll(async () => {
    const mod = await import('../../../../../../pages/api/trpc/insights/[trpc]');
    handler = mod.default;
  });

  it('handles GET request', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, method: 'GET' });
  });

  it('handles POST request', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: { data: 'test' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, method: 'POST' });
  });
});
