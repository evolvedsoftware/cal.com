import { describe, it, expect, beforeAll, vi } from 'vitest';
import { invokeHandler } from '../../../../../utils';

// Mock the underlying Alby webhook implementation
vi.mock('@calcom/app-store/alby/api/webhook', () => ({
  __esModule: true,
  default: async (req: any, res: any) => {
    // Simple stub: echo back request body
    res.json({ received: req.body });
  },
  config: { api: { bodyParser: false } },
}));

describe('Characterization test for pages/api/integrations/alby/webhook.ts', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    // Import the page that re-exports the default handler
    let mod;
    if (isAppRouter) {
      // @ts-ignore
      mod = await import('../../../../../../app/api/integrations/alby/webhook/route');
      handler = mod.POST || mod.GET || mod.default;
    } else {
      // @ts-ignore
      mod = await import('../../../../../../pages/api/integrations/alby/webhook');
      handler = mod.default;
    }
  });

  it('exports config with bodyParser disabled', async () => {
    let mod;
    if (isAppRouter) {
      // @ts-ignore
      mod = await import('../../../../../../app/api/integrations/alby/webhook/route');
    } else {
      // @ts-ignore
      mod = await import('../../../../../../pages/api/integrations/alby/webhook');
    }
    expect(mod.config).toEqual({ api: { bodyParser: false } });
  });

  it('invokes the re-exported handler and receives expected response', async () => {
    let response;
    if (isAppRouter) {
      const request = new Request('http://localhost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ test: 'value' }),
      });
      response = await handler(request);
    } else {
      response = await invokeHandler(handler, {
        type: 'pages',
        method: 'POST',
        query: {},
        body: { test: 'value' },
      });
    }
    const json = isAppRouter ? await response.json() : response.body;
    expect(json).toEqual({ received: { test: 'value' } });
    if (isAppRouter) {
      expect(response.status).toBe(200);
    } else {
      expect(response.status).toBeUndefined();
    }

  });
});
