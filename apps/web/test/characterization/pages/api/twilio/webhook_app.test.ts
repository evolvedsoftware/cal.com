import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../../test/utils';

// Mock constants
vi.mock('@calcom/lib/constants', () => ({
  __esModule: true,
  get IS_SMS_CREDITS_ENABLED() { return true; },
  WEBAPP_URL: 'http://example.com',
  IS_PRODUCTION: false,
}));

// Mock Twilio provider
vi.mock('@calcom/features/ee/workflows/lib/reminders/providers/twilioProvider', () => ({
  __esModule: true,
  validateWebhookRequest: vi.fn().mockResolvedValue(true),
  getCountryCodeForNumber: vi.fn().mockResolvedValue('US'),
  getMessageInfo: vi.fn().mockResolvedValue({ price: 0.05, numSegments: 1 }),
}));

// Mock Prisma
vi.mock('@calcom/prisma', () => {
  const mock = {
    membership: { findFirst: vi.fn().mockResolvedValue(undefined) },
    team: { findUnique: vi.fn().mockResolvedValue(undefined) },
  };
  return { __esModule: true, default: mock };
});

// Mock org id function
vi.mock('@calcom/lib/getOrgIdFromMemberOrTeamId', () => ({
  __esModule: true,
  getPublishedOrgIdFromMemberOrTeamId: vi.fn().mockResolvedValue(undefined),
}));

// Mock CreditService prototype
import { CreditService } from '@calcom/features/ee/billing/credit-service';
vi.spyOn(CreditService.prototype, 'chargeCredits').mockResolvedValue({ userId: 42 });
vi.spyOn(CreditService.prototype, 'calculateCreditsFromPrice').mockReturnValue(5);

let handler: any;

beforeAll(async () => {
  const mod = await import('../../../../../app/api/twilio/webhook/route');
  handler = mod.POST; // App Router POST handler
});

beforeEach(() => {
  vi.clearAllMocks();
});

async function callHandler(opts: { query: any; body: any; headers?: any }) {
  const url = new URL('http://example.com/api/twilio/webhook');
  Object.entries(opts.query).forEach(([k, v]) => url.searchParams.append(k, v as string));
  const request = new Request(url.toString(), {
    method: 'POST',
    headers: { 'x-twilio-signature': opts.headers?.['x-twilio-signature'] ?? 'sig' },
    body: JSON.stringify(opts.body),
  });
  const response = await handler(request);
  const json = await response.text();
  return { status: response.status, body: json };
}

describe('App Router Twilio webhook', () => {
  it('returns 401 when signature missing', async () => {
    const url = new URL('http://example.com/api/twilio/webhook');
    const request = new Request(url.toString(), { method: 'POST', body: JSON.stringify({ MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' }) });
    const response = await handler(request);
    expect(response.status).toBe(401);
    const txt = await response.text();
    expect(txt).toBe('Missing Twilio signature');
  });

  it('returns 401 when signature invalid', async () => {
    const { validateWebhookRequest } = await import('@calcom/features/ee/workflows/lib/reminders/providers/twilioProvider');
    (validateWebhookRequest as any).mockResolvedValue(false);
    const res = await callHandler({ query: {}, body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' }, headers: { 'x-twilio-signature': 'sig' } });
    expect(res.status).toBe(401);
    expect(res.body).toBe('Invalid Twilio signature');
  });

  it('handles non‑delivered status', async () => {
    const res = await callHandler({ query: {}, body: { MessageStatus: 'sent', To: '+123', SmsSid: 'sid' }, headers: { 'x-twilio-signature': 'sig' } });
    expect(res.status).toBe(200);
    expect(res.body).toBe('SMS not yet delivered/undelivered');
  });

  it('charges free credits for US/CA team', async () => {
    const { getCountryCodeForNumber } = await import('@calcom/features/ee/workflows/lib/reminders/providers/twilioProvider');
    (getCountryCodeForNumber as any).mockResolvedValue('US');
    const res = await callHandler({ query: { teamId: '123', bookingUid: 'uid' }, body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' }, headers: { 'x-twilio-signature': 'sig' } });
    expect(res.status).toBe(200);
    expect(res.body).toContain('Credits set to 0');
  });

  // Additional tests can be added similarly
});
