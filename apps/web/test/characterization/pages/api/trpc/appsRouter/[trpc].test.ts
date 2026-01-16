import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../utils';
import prisma from '@calcom/prisma';

// Mock prisma
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    verificationToken: { findFirst: vi.fn(), delete: vi.fn() },
  },
}));

// Mock createNextApiHandler to return a simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: (router: any) => async (req: any, res: any) => {
    // Respond with router name if available
    res.status(200).json({ ok: true, routerName: router?.name ?? 'unknown' });
  },
}));

// Mock appsRouter
vi.mock('@calcom/trpc/server/routers/viewer/apps/_router', () => ({
  __esModule: true,
  appsRouter: { name: 'appsRouter' },
}));

describe('Characterization test for pages/api/trpc/appsRouter/[trpc].ts', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    if (isAppRouter) {
      const mod = await import('../../../../../../app/api/trpc/appsRouter/[trpc]/route');
      handler = mod.GET || mod.POST || mod.default;
    } else {
      const mod = await import('../../../../../../pages/api/trpc/appsRouter/[trpc]');
      // Handle default export structure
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
      const request = new Request('http://localhost/api/trpc/appsRouter', { method: 'GET' });
      const response = await handler(request);
      const json = await response.json();
      expect(response.status).toBe(200);
      expect(json).toEqual({ ok: true, routerName: 'appsRouter' });
    } else {
      const res = await invokeHandler(handler, {
        type: 'pages',
        method: 'GET',
        query: {},
        body: {},
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ ok: true, routerName: 'appsRouter' });
    }
  });
});
