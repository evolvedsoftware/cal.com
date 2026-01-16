import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { prisma } from '@calcom/prisma';
import stripe from '@calcom/features/ee/payments/server/stripe';
import { POST } from '../../../../../../app/api/integrations/subscriptions/webhook/route';
import { invokeHandler } from '../../../../../utils';






// Mock prisma credential model
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  prisma: {
    credential: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  },
}));

// Mock Stripe webhook construction
vi.mock('@calcom/features/ee/payments/server/stripe', () => ({
  __esModule: true,
  default: {
    webhooks: {
      constructEvent: vi.fn(),
    },
  },
}));
// Mock micro buffer to provide dummy payload

vi.mock('micro', () => ({
  __esModule: true,
  buffer: vi.fn(() => Buffer.from('dummy')), // returns a Buffer
}));

describe('Webhook handler characterization', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true'; // detect router mode

  beforeAll(async () => {
    if (isAppRouter) {
      const mod = await import('../../../../../../app/api/integrations/subscriptions/webhook/route');
      handler = mod.POST;
    } else {
      const mod = await import('../../../../../../pages/api/integrations/subscriptions/webhook');
      handler = mod.default;
    }
  });

  beforeEach(() => {
    vi.resetAllMocks();
    process.env.STRIPE_WEBHOOK_SECRET_APPS = 'test_secret';
  });

  it('rejects non-POST methods', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
      body: {},
    });
    expect(res.status).toBe(405);
    expect(res.body.message).toContain('Method Not Allowed');
  });

  it('rejects missing stripe-signature header', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Missing stripe-signature');
  });

  it('rejects missing webhook secret env var', async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET_APPS;
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
      headers: { 'stripe-signature': 'sig' },
    });
    expect(res.status).toBe(500);
    expect(res.body.message).toContain('Missing process.env.STRIPE_WEBHOOK_SECRET_APPS');
  });

  it('handles unknown event type', async () => {
    // Mock constructEvent to return unknown type before invoking handler
    stripe.webhooks.constructEvent.mockReturnValue({
      type: 'unknown.event',
      data: { object: {} },
    });
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
      headers: { 'stripe-signature': 'sig' },
    });
    expect(res.status).toBe(202);
    expect(res.body.message).toContain('Unhandled Stripe Webhook event type unknown.event');
  });


  it('returns 400 when subscription ID missing in updated event', async () => {
    const event = {
      type: 'customer.subscription.updated',
      data: { object: { /* no id */ status: 'active' } },
    };
    stripe.webhooks.constructEvent.mockReturnValue(event);
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
      headers: { 'stripe-signature': 'sig' },
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Subscription ID not found');
  });

  it('returns 400 when subscription ID missing in deleted event', async () => {
    const event = {
      type: 'customer.subscription.deleted',
      data: { object: { /* no id */ status: 'canceled' } },
    };
    stripe.webhooks.constructEvent.mockReturnValue(event);
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
      headers: { 'stripe-signature': 'sig' },
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Subscription ID not found');
  });

  it('processes subscription.updated successfully', async () => {
    const event = {
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_123', status: 'active' } },
    };
    (stripe as any).webhooks.constructEvent.mockReturnValue(event);
    (prisma as any).credential.findFirst.mockResolvedValue({ id: 1 });
    (prisma as any).credential.update.mockResolvedValue({});

    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
      headers: { 'stripe-signature': 'sig' },
    });
    // Ensure prisma update called with correct status
    expect(prisma.credential.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { paymentStatus: 'active' },
    });
  });

  it('processes subscription.deleted successfully', async () => {
    const event = {
      type: 'customer.subscription.deleted',
      data: { object: { id: 'sub_456', status: 'canceled' } },
    };
    (stripe as any).webhooks.constructEvent.mockReturnValue(event);
    (prisma as any).credential.findFirst.mockResolvedValue({ id: 2 });
    (prisma as any).credential.update.mockResolvedValue({});

    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
      headers: { 'stripe-signature': 'sig' },
    });
    expect(res.body.received).toBe(true);
    expect(prisma.credential.update).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { paymentStatus: 'inactive', billingCycleStart: null },
    });
  });



  it('returns 202 when credential not found for updated event via invokeHandler', async () => {
    const event = {
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_missing', status: 'active' } },
    };
    (stripe as any).webhooks.constructEvent.mockReturnValue(event);
    (prisma as any).credential.findFirst.mockResolvedValue(null);
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
      headers: { 'stripe-signature': 'sig' },
    });
    expect(res.status).toBe(202);
    expect(res.body.message).toContain('No credential found with subscription ID sub_missing');
  });


  it('returns 202 when credential not found for deleted event via invokeHandler', async () => {
    const event = {
      type: 'customer.subscription.deleted',
      data: { object: { id: 'sub_missing', status: 'canceled' } },
    };
    (stripe as any).webhooks.constructEvent.mockReturnValue(event);
    (prisma as any).credential.findFirst.mockResolvedValue(null);
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
      headers: { 'stripe-signature': 'sig' },
    });
    expect(res.status).toBe(202);
    expect(res.body.message).toContain('No credential found with subscription ID sub_missing');
  });
});
