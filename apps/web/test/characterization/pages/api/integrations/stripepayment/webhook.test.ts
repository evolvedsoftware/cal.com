import { describe, it, expect, beforeAll, vi } from 'vitest';
import { invokeHandler } from '../../../../../utils';


vi.mock('@calcom/features/ee/payments/api/webhook', () => ({ __esModule: true, default: async (req: any, res: any) => { res.json({ received: true }); }, config: { api: { bodyParser: false } } }));
describe('Characterization test for pages/api/integrations/stripepayment/webhook.ts', () => {
  let handler: any;

  beforeAll(async () => {
    // Import the page that re-exports the default handler
    const mod = await import('../../../../../../pages/api/integrations/stripepayment/webhook');
    handler = mod.default;
  });

  it('exports config with bodyParser disabled', async () => {
    const mod = await import('../../../../../../pages/api/integrations/stripepayment/webhook');
    expect(mod.config).toEqual({ api: { bodyParser: false } });
  });

  it('invokes the re-exported handler and receives expected response', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
    });
    expect(res.body).toEqual({ received: true });
    // The stub does not set a status, so status may be undefined; ensure no error occurs
    expect(res.status).toBeUndefined();
  });
});
