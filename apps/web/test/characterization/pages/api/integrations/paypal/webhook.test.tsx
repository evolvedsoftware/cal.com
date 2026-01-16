import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../../utils';

// Mock the underlying PayPal webhook implementation
vi.mock('@calcom/app-store/paypal/api/webhook', () => ({
  __esModule: true,
  default: vi.fn(async (req: any, res: any) => {
    // Simulate successful handling
    res.status(200).json({ received: true });
  }),
}));

import handler, { config } from '../../../../../../pages/api/integrations/paypal/webhook';

describe('Characterization test for pages/api/integrations/paypal/webhook.ts', () => {
  beforeAll(() => {
    // Ensure the mock is applied before importing handler
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('should export config with bodyParser disabled', () => {
    expect(config).toBeDefined();
    expect(config.api.bodyParser).toBe(false);
  });

  it('should handle POST request and return received true', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });
  });
});
