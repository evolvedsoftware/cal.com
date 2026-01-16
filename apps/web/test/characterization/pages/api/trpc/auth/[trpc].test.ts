import { describe, it, expect, beforeAll, vi } from 'vitest';
import { invokeHandler } from '../../../../../utils';

// Mock the createNextApiHandler to return a simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: (router: any) => async (req: any, res: any) => {
    // Respond with a JSON indicating success and router name if available
    res.status(200).json({ ok: true, routerName: router?.name ?? 'unknown' });
  },
}));

// Mock the auth router to avoid heavy imports
vi.mock('@calcom/trpc/server/routers/viewer/auth/_router', () => ({
  __esModule: true,
  authRouter: { name: 'authRouter' },
}));

describe('Characterization test for pages/api/trpc/auth/[trpc].ts', () => {
  let handler: any;

  beforeAll(async () => {
    const mod = await import('../../../../../../pages/api/trpc/auth/[trpc]');
    handler = mod.default;
  });

  it('should respond with status 200 and router name', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, routerName: 'authRouter' });
  });
});
