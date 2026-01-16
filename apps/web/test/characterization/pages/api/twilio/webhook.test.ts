import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
// Import invokeHandler utility
import { invokeHandler } from '../../../../../test/utils';
import * as constants from '@calcom/lib/constants';

// Mock constants with dynamic flag
let smsCreditsEnabled = true;
vi.mock('@calcom/lib/constants', () => ({
  __esModule: true,
  get IS_SMS_CREDITS_ENABLED() { return smsCreditsEnabled; },
  WEBAPP_URL: 'http://example.com',
  IS_PRODUCTION: false,
}));

// Define isAppRouter flag
const isAppRouter = process.env.USE_APP_ROUTER === 'true';
vi.mock('@calcom/features/ee/workflows/lib/reminders/providers/twilioProvider', () => ({
  __esModule: true,
  validateWebhookRequest: vi.fn(),
  getCountryCodeForNumber: vi.fn(),
  getMessageInfo: vi.fn(),
}));

// No module mock for CreditService; we'll spy on its prototype in beforeEach

vi.mock('@calcom/lib/getOrgIdFromMemberOrTeamId', () => ({
  __esModule: true,
  getPublishedOrgIdFromMemberOrTeamId: vi.fn(),
}));

vi.mock('@calcom/prisma', () => {
  const mockPrisma = {
    membership: { findFirst: vi.fn() },
    team: { findUnique: vi.fn() },
    $transaction: vi.fn().mockResolvedValue({}),
  };
  return {
    __esModule: true,
    default: mockPrisma,
    prisma: mockPrisma,
  };
});

import { CreditService } from '@calcom/features/ee/billing/credit-service';

let handler: any;
beforeAll(async () => {
  const mod = await import('../../../../../pages/api/twilio/webhook');
  handler = mod.default;
});

// No mock for CreditService; we'll spy on its prototype methods in beforeEach
import * as twilioProvider from '@calcom/features/ee/workflows/lib/reminders/providers/twilioProvider';
import { getPublishedOrgIdFromMemberOrTeamId } from '@calcom/lib/getOrgIdFromMemberOrTeamId';
import prisma from '@calcom/prisma';

describe('Characterization test for pages/api/twilio/webhook.ts', () => {
  


  
  beforeEach(async () => {
    vi.clearAllMocks();
    // Ensure SMS credits enabled for default tests
    smsCreditsEnabled = true;
    // Default mock behaviours for most tests
    (twilioProvider.validateWebhookRequest as any).mockResolvedValue(true);
    (twilioProvider.getCountryCodeForNumber as any).mockResolvedValue('US');
    (twilioProvider.getMessageInfo as any).mockResolvedValue({ price: 0.05, numSegments: 1 });
    (prisma.membership.findFirst as any).mockResolvedValue(undefined);
    (prisma.team.findUnique as any).mockResolvedValue(undefined);
    (getPublishedOrgIdFromMemberOrTeamId as any).mockResolvedValue(undefined);
    // Handler already loaded in beforeAll
    // Spy on CreditService prototype methods
    vi.spyOn(CreditService.prototype, 'chargeCredits').mockResolvedValue({ userId: 42 });
    vi.spyOn(CreditService.prototype, 'calculateCreditsFromPrice').mockReturnValue(5);
  });

  it('returns 401 when signature missing', async () => {
    // reload not needed, use existing handler
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' },
      headers: {}, // no signature header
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
    // Disable SMS credits for this test
    smsCreditsEnabled = false;
    // Reload handler to pick up changed constant
    // no reload needed, use existing handler
    const res: any = await invokeHandler(handler, {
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
      query: { teamId: '123', bookingUid: 'uid' },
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
      query: { userId: '42', bookingUid: 'uid' },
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
    // chargeCredits mock already set in beforeEach

  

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
});

  it('returns 401 when neither userId nor teamId provided', async () => {
    // Ensure signature is valid and SMS credits enabled
    // Ensure signature validation passes
    twilioProvider.validateWebhookRequest.mockResolvedValue(true);
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {}, // no userId or teamId
      body: { MessageStatus: 'delivered', To: '+123', SmsSid: 'sid' },
      headers: { 'x-twilio-signature': 'sig' },
    });
    expect(res.status).toBe(401);
    expect(res.body).toBe('Team or user id is required');
  });

  it('returns 500 when no charge target found', async () => {
    // Setup mocks for free path not taken
    // Use mocked twilioProvider
    twilioProvider.validateWebhookRequest.mockResolvedValue(true);
    twilioProvider.getCountryCodeForNumber.mockResolvedValue('GB');
    twilioProvider.getMessageInfo.mockResolvedValue({ price: 0.1, numSegments: 1 });
    (prisma.team.findUnique as any).mockResolvedValue(undefined);
    (getPublishedOrgIdFromMemberOrTeamId as any).mockResolvedValue(undefined);
    // Make chargeCredits return null to trigger 500
    // CreditService is imported at top; mock chargeCredits to return null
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

