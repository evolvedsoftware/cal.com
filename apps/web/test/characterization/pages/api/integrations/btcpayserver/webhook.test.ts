import { describe, it, expect, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../utils';

// Mock the underlying webhook implementation from the app-store
vi.mock('@calcom/app-store/btcpayserver/api/webhook', () => ({
  __esModule: true,
  default: vi.fn(async (req: any, res: any) => {
    // Simulate a successful webhook response
    res.status(200).json({ ok: true });
  }),
}));

// Import the re-exported handler and its config
// Dynamic import based on USE_APP_ROUTER flag
let webhookHandler: any;
let config: any;


describe('Characterization test for pages/api/integrations/btcpayserver/webhook.ts', () => {
  beforeAll(async () => {
    if (process.env.USE_APP_ROUTER === 'true') {
      const mod = await import('../../../../../../app/api/integrations/btcpayserver/webhook/route');
      webhookHandler = mod.GET; // use GET (or POST) handler
      config = mod.config;
    } else {
      const mod = await import('../../../../../../pages/api/integrations/btcpayserver/webhook');
      webhookHandler = mod.default || mod;
      config = mod.config;
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exports the correct config with bodyParser disabled', () => {
    expect(config).toBeDefined();
    expect(config.api.bodyParser).toBe(false);
  });

  it('handler should invoke the mocked webhook and return 200 with ok:true', async () => {
    // Build a mock request for App Router or pages
    const request = { method: 'POST', headers: {}, body: {} } as any;
    // For App Router, handler expects (request) and returns Response
    // For pages, we use invokeHandler utility
    let res;
    if (process.env.USE_APP_ROUTER === 'true') {
      const response: Response = await webhookHandler(request);
      const json = await response.json();
      res = { status: response.status, body: json };
    } else {
      const { invokeHandler } = await import('../../../../utils');
      res = await invokeHandler(webhookHandler, { type: 'pages', method: 'POST', query: {}, body: {} });
    }
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});
