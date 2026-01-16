import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../utils';
import prisma from '@calcom/prisma';

// Mock createNextApiHandler to return a simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn((router: any, publicFlag?: boolean) => {
    return async (req: any, res: any) => {
      // Respond with JSON indicating router name and public flag
      res.status(200).json({ ok: true, router: router?.name ?? 'unknown', public: publicFlag ?? false });
    };
  }),
}));

// Mock the publicViewerRouter
vi.mock('@calcom/trpc/server/routers/publicViewer/_router', () => ({
  __esModule: true,
  publicViewerRouter: { name: 'publicViewerRouter' },
}));

// Mock Prisma client models used in the handler
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    verificationToken: { findFirst: vi.fn(), delete: vi.fn() },
  },
}));

describe('Characterization test for pages/api/trpc/public/[trpc].ts', () => {
  let handler: any;

  beforeAll(async () => {
    if (process.env.USE_APP_ROUTER === 'true') {
      // App Router path
      // @ts-ignore
      const mod = await import('../../../../../../app/api/trpc/public/[trpc]/route');
      handler = mod.GET; // use GET handler
    } else {
      // Pages router path
      // @ts-ignore
      const mod = await import('../../../../../../pages/api/trpc/public/[trpc]');
      handler = mod.default || mod.handler;
    }
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should respond with a status for a basic GET request', async () => {
    const res = await invokeHandler(handler, {
      type: process.env.USE_APP_ROUTER === 'true' ? 'app' : 'pages',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.status).toBeDefined();
  });
});
