import { describe, it, expect, vi } from 'vitest';
import { GET, POST, config } from '../../../../../../../app/api/integrations/stripepayment/webhook/route';

// Mock the underlying webhook implementation used by the route
vi.mock('@calcom/features/ee/payments/api/webhook', () => ({
  __esModule: true,
  default: async (req: any, res: any) => {
    // Echo back the request body for verification
    res.json({ received: req.body });
  },
  config: { api: { bodyParser: false } },
}));

describe('App Router Stripe webhook route', () => {
  it('exports config with bodyParser disabled', () => {
    expect(config).toEqual({ api: { bodyParser: false } });
  });

  it('GET returns 200 with empty body', async () => {
    const response = await GET(new Request('http://localhost'));
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).toBe('');
  });

  it('POST forwards request and returns JSON response', async () => {
    const payload = { foo: 'bar' };
    const request = new Request('http://localhost', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const response = await POST(request);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json).toEqual({ received: payload });
  });
});
