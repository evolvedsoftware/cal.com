import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../../../utils';

// Mock the underlying PayPal webhook handler
vi.mock('@calcom/app-store/paypal/api/webhook', () => ({
  __esModule: true,
  default: vi.fn(async (req: any, res: any) => {
    // Simulate successful handling
    res.status(200).json({ received: true });
  }),
}));

describe('Characterization test for apps/web/app/api/integrations/paypal/webhook/route.ts', () => {
  let handler: any;

  beforeAll(async () => {
    const mod = await import('../../../../../../../app/api/integrations/paypal/webhook/route');
    handler = mod.POST;
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should handle POST request and return received true', async () => {
    const res = await invokeHandler(handler, {
      type: 'app',
      method: 'POST',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });
  });
});
