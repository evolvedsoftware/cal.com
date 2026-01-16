import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import { invokeHandler } from '../../../utils';
import handler from '../../../../../pages/api/book/recurring-event';

// Mock dependencies
import { checkRateLimitAndThrowError } from '@calcom/lib/checkRateLimitAndThrowError';
import { getServerSession } from '@calcom/features/auth/lib/getServerSession';
import { getRecurringBookingService } from '@calcom/features/bookings/di/RecurringBookingService.container';
vi.mock('@calcom/lib/server/checkCfTurnstileToken', () => ({
  checkCfTurnstileToken: vi.fn(),
}));
import { checkCfTurnstileToken } from '@calcom/lib/server/checkCfTurnstileToken';

const mockIp = '1.2.3.4';
vi.mock('@calcom/features/auth/lib/getServerSession', () => ({
  getServerSession: vi.fn(),
}));
vi.mock('@calcom/features/bookings/di/RecurringBookingService.container', () => ({
  getRecurringBookingService: vi.fn(),
}));
vi.mock('@calcom/lib/checkRateLimitAndThrowError', () => ({
  __esModule: true,
  checkRateLimitAndThrowError: vi.fn(),
}));
vi.mock('@calcom/lib/getIP', () => ({
  __esModule: true,
  default: vi.fn(() => mockIp),
}));
vi.mock('@calcom/lib/server/PiiHasher', () => ({
  piiHasher: { hash: vi.fn(() => 'hashedIp') },
}));






describe('Characterization test for pages/api/book/recurring-event.ts', () => {
  const mockCreated = [{ id: 123 }];
  const mockSession = { user: { id: 42 } };

  beforeEach(() => {
    vi.clearAllMocks();


    // checkRateLimitAndThrowError is mocked via import above
    checkRateLimitAndThrowError.mockResolvedValue(undefined);

    getServerSession.mockResolvedValue(mockSession);
    getRecurringBookingService.mockReturnValue({
      createBooking: vi.fn().mockResolvedValue(mockCreated),
    });
    checkCfTurnstileToken.mockResolvedValue(undefined);
  });

  it('creates recurring booking without Cloudflare Turnstile', async () => {
    delete process.env.NEXT_PUBLIC_CLOUDFLARE_USE_TURNSTILE_IN_BOOKER;
    const req: any = { method: 'POST', body: [{ some: 'data' }] };
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: req.body,
    });
    expect(res.body).toEqual(mockCreated);
    expect(checkCfTurnstileToken).not.toHaveBeenCalled();
    // Use the mocked checkRateLimitAndThrowError from beforeEach
    expect(checkRateLimitAndThrowError).toHaveBeenCalledWith({
      rateLimitingType: 'core',
      identifier: `createRecurringBooking:${'hashedIp'}`,
    });
    
    expect(getRecurringBookingService).toHaveBeenCalled();
    const service = getRecurringBookingService();
    expect(service.createBooking).toHaveBeenCalledWith({
      bookingData: req.body,
      bookingMeta: {
        userId: mockSession.user.id,
        platformClientId: undefined,
        platformCancelUrl: undefined,
        platformBookingUrl: undefined,
        platformRescheduleUrl: undefined,
        platformBookingLocation: undefined,
        noEmail: undefined,
      },
      creationSource: 'WEBAPP',
    });
  });

  it('creates recurring booking with Cloudflare Turnstile', async () => {
    process.env.NEXT_PUBLIC_CLOUDFLARE_USE_TURNSTILE_IN_BOOKER = '1';
    const cfToken = 'token123';
    const req: any = { method: 'POST', body: [{ cfToken }] };
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: req.body,
    });
    expect(res.body).toEqual(mockCreated);

    expect(checkCfTurnstileToken).toHaveBeenCalledWith({
      token: cfToken,
      remoteIp: mockIp,
    });
  });
});
