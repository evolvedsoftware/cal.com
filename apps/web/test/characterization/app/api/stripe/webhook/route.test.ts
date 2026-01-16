import { describe, it, expect, beforeAll, vi } from 'vitest';
import { POST, config } from '../../../../../../app/api/stripe/webhook/route';

// Mock the billing webhook handler
vi.mock('@calcom/features/ee/billing/api/webhook', () => ({
  __esModule: true,
  default: async (req: any, res: any) => {
    // Simple mock response
    res.json({ received: true });
  },
  config: { api: { bodyParser: false } },
}));

describe('App Router Stripe webhook route', () => {
  it('exports config with bodyParser disabled', () => {
    expect(config).toEqual({ api: { bodyParser: false } });
  });

  it('handles POST request and returns expected JSON', async () => {
    const request = new Request('http://localhost', {
      method: 'POST',
      headers: { 'stripe-signature': 'test-signature' },
      body: JSON.stringify({}),
    });
    const response = await POST(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json).toEqual({ received: true });
  });
});
