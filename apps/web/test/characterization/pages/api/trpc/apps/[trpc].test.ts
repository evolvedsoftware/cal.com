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

// Mock the appsRouter (content not used)
vi.mock('@calcom/trpc/server/routers/viewer/apps/_router', () => ({
  appsRouter: {},
}));

describe('Characterization test for pages/api/trpc/apps/[trpc].ts', () => {
  let handler: any;

  beforeAll(async () => {
    const mod = await import('../../../../../../pages/api/trpc/apps/[trpc]');
    handler = mod.default;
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
