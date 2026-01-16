import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../../test/utils';

// Mock constants
vi.mock('@calcom/lib/constants', () => ({
  __esModule: true,
  get IS_SMS_CREDITS_ENABLED() { return true; },
  WEBAPP_URL: 'http://example.com',
}));

// Mock Twilio provider
vi.mock('@calcom/features/ee/workflows/lib/reminders/providers/twilioProvider', () => ({
  __esModule: true,
  validateWebhookRequest: vi.fn().mockResolvedValue(true),
  getCountryCodeForNumber: vi.fn().mockResolvedValue('GB'),
  getMessageInfo: vi.fn().mockResolvedValue({ price: 0.1, numSegments: 1 }),
}));

// Mock Prisma
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    membership: { findFirst: vi.fn().mockResolvedValue(undefined) },
    team: { findUnique: vi.fn().mockResolvedValue(undefined) },
  },
}));

// Mock org id helper
vi.mock('@calcom/lib/getOrgIdFromMemberOrTeamId', () => ({
  __esModule: true,
  getPublishedOrgIdFromMemberOrTeamId: vi.fn().mockResolvedValue(undefined),
}));

// We'll spy on CreditService prototype
vi.mock('@calcom/features/ee/billing/credit-service', () => ({
  __esModule: true,
  CreditService: class {
    async chargeCredits() { return { userId: 1 }; }
    calculateCreditsFromPrice(price) { return price * 10; }
  },
}));

import { CreditService } from '@calcom/features/ee/billing/credit-service';
import * as twilioProvider from '@calcom/features/ee/workflows/lib/reminders/providers/twilioProvider';
import { getPublishedOrgIdFromMemberOrTeamId } from '@calcom/lib/getOrgIdFromMemberOrTeamId';
import prisma from '@calcom/prisma';

const isAppRouter = process.env.USE_APP_ROUTER === 'true';
let handler: any;

beforeAll(async () => {
  const mod = await import('../../../../../pages/api/twilio/webhook');
  handler = mod.default;
});

beforeEach(() => {
  vi.clearAllMocks();
  // Reset default mock behaviours
  (twilioProvider.validateWebhookRequest as any).mockResolvedValue(true);
  (twilioProvider.getCountryCodeForNumber as any).mockResolvedValue('GB');
  (twilioProvider.getMessageInfo as any).mockResolvedValue({ price: 0.1, numSegments: 1 });
  (prisma.membership.findFirst as any).mockResolvedValue(undefined);
  (prisma.team.findUnique as any).mockResolvedValue(undefined);
  (getPublishedOrgIdFromMemberOrTeamId as any).mockResolvedValue(undefined);
  vi.spyOn(CreditService.prototype, 'chargeCredits').mockResolvedValue({ userId: 1 });
  vi.spyOn(CreditService.prototype, 'calculateCreditsFromPrice').mockReturnValue(1);
});

describe('Characterization test for pages/api/twilio/webhook.ts', () => {
  it('returns 401 when signature missing', async () => {
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' },
      headers: {},
    });
    expect(res.status).toBe(401);
    expect(res.body).toBe('Missing Twilio signature');
  });

  it('returns 401 when signature invalid', async () => {
    (twilioProvider.validateWebhookRequest as any).mockResolvedValue(false);
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(401);
    expect(res.body).toBe('Invalid Twilio signature');
  });

  it('returns early for non‑delivered status', async () => {
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: { MessageStatus: 'sent', To: '+123', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toBe('SMS not yet delivered/undelivered');
  });

  it('returns when SMS credits disabled', async () => {
    // Override constant via mock implementation
    vi.doMock('@calcom/lib/constants', () => ({
      __esModule: true,
      get IS_SMS_CREDITS_ENABLED() { return false; },
      WEBAPP_URL: 'http://example.com',
    }));
    // Reload handler to pick up new constant
    const mod = await import('../../../../../pages/api/twilio/webhook');
    const disabledHandler = mod.default;
    const res: any = await invokeHandler(disabledHandler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toBe('SMS credits are not enabled.');
  });

  it('charges free credits for US/CA team', async () => {
    (twilioProvider.getCountryCodeForNumber as any).mockResolvedValue('US');
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: { teamId: '10', bookingUid: 'uid' },
      body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toContain('Credits set to 0');
  });

  it('finds team via membership when only userId provided (US)', async () => {
    (prisma.membership.findFirst as any).mockResolvedValue({ teamId: 99 });
    (twilioProvider.getCountryCodeForNumber as any).mockResolvedValue('US');
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: { userId: '5', bookingUid: 'uid' },
      body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toContain('Credits set to 0');
  });

  it('charges organization when org found', async () => {
    (twilioProvider.getCountryCodeForNumber as any).mockResolvedValue('GB');
    (prisma.team.findUnique as any).mockResolvedValue({ isOrganization: true, id: 55 });
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: { teamId: '55', bookingUid: 'uid' },
      body: { MessageStatus: 'delivered', To: '+44', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toContain('SMS are free for organizations');
  });

  it('charges credits based on price when no free path', async () => {
    (twilioProvider.getCountryCodeForNumber as any).mockResolvedValue('GB');
    (prisma.team.findUnique as any).mockResolvedValue(undefined);
    (getPublishedOrgIdFromMemberOrTeamId as any).mockResolvedValue(undefined);
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: { userId: '42', bookingUid: 'uid' },
      body: { MessageStatus: 'delivered', To: '+44', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toContain('Expense log with');
    expect(CreditService.prototype.chargeCredits).toHaveBeenCalled();
  });

  it('returns 401 when neither userId nor teamId provided', async () => {
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(401);
    expect(res.body).toBe('Team or user id is required');
  });

  it('returns 500 when no charge target found', async () => {
    (twilioProvider.getCountryCodeForNumber as any).mockResolvedValue('GB');
    (twilioProvider.getMessageInfo as any).mockResolvedValue({ price: 0.1, numSegments: 1 });
    (prisma.team.findUnique as any).mockResolvedValue(undefined);
    (getPublishedOrgIdFromMemberOrTeamId as any).mockResolvedValue(undefined);
    vi.spyOn(CreditService.prototype, 'chargeCredits').mockResolvedValue(null);
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: { userId: '99' },
      body: { MessageStatus: 'delivered', To: '+44', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(500);
    expect(res.body).toBe('No team or users found to be charged');
  });
});
