import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../utils';
import prisma from '@calcom/prisma';

// Mock imports used by the handler
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    verificationToken: { findFirst: vi.fn(), delete: vi.fn() },
  },
}));

// Mock trpc server handler creation to simply return a handler that responds with JSON
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn(() => {
    return async (req: any, res: any) => {
      // Simulate a simple response
      res.status(200).json({ ok: true, method: req.method });
    };
  }),
}));

// Mock webhook router (not used directly but required for import)
vi.mock('@calcom/trpc/server/routers/viewer/webhook/_router', () => ({
  __esModule: true,
  webhookRouter: {},
}));

describe('Characterization test for pages/api/trpc/webhook/[trpc].ts', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    if (isAppRouter) {
      const mod = await import('../../../../../../app/api/trpc/webhook/[trpc]/route.ts');
      handler = mod.GET || mod.POST || mod.default;
    } else {
      const mod = await import('../../../../../../pages/api/trpc/webhook/[trpc]');
      handler = mod.default || mod.handler;
    }
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should handle GET request', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, method: 'GET' });
  });

  it('should handle POST request', async () => {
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
