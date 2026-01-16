import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../../utils';
import prisma from '@calcom/prisma';

// Mock prisma
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    verificationToken: { findFirst: vi.fn(), delete: vi.fn() },
  },
}));

// Mock createNextApiHandler to return simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: (router: any) => async (req: any, res: any) => {
    res.status(200).json({ ok: true, routerName: router?.name ?? 'unknown' });
  },
}));

// Mock holidaysRouter
vi.mock('@calcom/trpc/server/routers/viewer/holidays/_router', () => ({
  __esModule: true,
  holidaysRouter: { name: 'holidaysRouter' },
}));

describe('Characterization test for pages/api/trpc/holidays/[trpc].ts', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    if (isAppRouter) {
      const mod = await import('../../../../../../app/api/trpc/holidays/[trpc]/route');
      handler = mod.GET || mod.POST || mod.default;
    } else {
      const mod = await import('../../../../../../pages/api/trpc/holidays/[trpc]');
      if (mod.default && mod.default.POST && typeof mod.default.POST.then === 'function') {
        const resolved = await mod.default.POST;
        handler = resolved.default || resolved;
      } else if (mod.default && mod.default.GET && typeof mod.default.GET.then === 'function') {
        const resolved = await mod.default.GET;
        handler = resolved.default || resolved;
      } else {
        handler = mod.default || mod.handler;
      }
    }
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should handle basic request', async () => {
    if (isAppRouter) {
      const request = new Request('http://localhost/api/trpc/holidays', { method: 'GET' });
      const response = await handler(request);
      const json = await response.json();
      expect(response.status).toBe(200);
      expect(json).toEqual({ ok: true, routerName: 'holidaysRouter' });
    } else {
      const res = await invokeHandler(handler, {
        type: 'pages',
        method: 'GET',
        query: {},
        body: {},
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true, routerName: 'holidaysRouter' });
    }
  });
});
