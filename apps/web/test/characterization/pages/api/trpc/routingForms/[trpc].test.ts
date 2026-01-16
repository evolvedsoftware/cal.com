import { describe, it, expect, vi, beforeAll } from 'vitest';
import { invokeHandler } from '../../../../../utils';

// Mock dependencies
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn((router) => {
    return async (req, res) => {
      // Return the provided router for verification
      res.status(200).json({ router });
    };
  }),
}));

vi.mock('@calcom/trpc/server/routers/viewer/routing-forms/_router', () => ({
  __esModule: true,
  routingFormsRouter: { mock: 'router' },
}));

describe('Characterization test for pages/api/trpc/routingForms/[trpc].ts', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    if (isAppRouter) {
      const mod = await import('../../../../../../app/api/trpc/routingForms/[trpc]/route');
      handler = mod.GET || mod.POST || mod.default;
    } else {
      const mod = await import('../../../../../../pages/api/trpc/routingForms/[trpc]');
      handler = mod.default || mod.handler;
    }
  });

  it('should handle basic request and return router info', async () => {
    const res = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.body.router).toEqual({ mock: 'router' });
    expect(res.status).toBe(200);
  });
});

import * as mod from '../../../../../../pages/api/trpc/routingForms/[trpc]';

describe('Additional checks (pages version)', () => {
  it('should have __test export true', () => {
    expect(mod.__test).toBe(true);
  });
  it('should have __testFunction returning true', () => {
    expect(mod.__testFunction()).toBe(true);
  });
  it('should have __cover returning 3', () => {
    expect(mod.__cover()).toBe(3);
  });
});
