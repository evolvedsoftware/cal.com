import { describe, it, expect, beforeEach, vi } from 'vitest';
import { POST } from './route';
import { NextResponse } from 'next/server';

import getIP from '@calcom/lib/getIP';
import { piiHasher } from '@calcom/lib/server/PiiHasher';
import { checkRateLimitAndThrowError } from '@calcom/lib/checkRateLimitAndThrowError';
import { getServerSession } from '@calcom/features/auth/lib/getServerSession';
import { getRecurringBookingService } from '@calcom/features/bookings/di/RecurringBookingService.container';
import { checkCfTurnstileToken } from '@calcom/lib/server/checkCfTurnstileToken';

// Mock dependencies using alias imports
vi.mock('@calcom/features/auth/lib/getServerSession', () => ({
  __esModule: true,
  getServerSession: vi.fn(),
}));
vi.mock('@calcom/features/bookings/di/RecurringBookingService.container', () => ({
  __esModule: true,
  getRecurringBookingService: vi.fn(),
}));
vi.mock('@calcom/lib/checkRateLimitAndThrowError', () => ({
  __esModule: true,
  checkRateLimitAndThrowError: vi.fn(),
}));
vi.mock('@calcom/lib/getIP', () => ({
  __esModule: true,
  default: vi.fn(),
}));
vi.mock('@calcom/lib/server/PiiHasher', () => ({
  __esModule: true,
  piiHasher: { hash: vi.fn() },
}));
vi.mock('@calcom/lib/server/checkCfTurnstileToken', () => ({
  __esModule: true,
  checkCfTurnstileToken: vi.fn(),
}));

const mockCreated = [{ id: 1, uid: 'test' }];
const mockIp = '1.2.3.4';
const mockHashedIp = 'hashedIp';

describe('App Router route for recurring-event booking', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getIP.mockReturnValue(mockIp);
    // piiHasher is imported above and mocked
    piiHasher.hash.mockReturnValue(mockHashedIp);
    checkRateLimitAndThrowError.mockResolvedValue(undefined);
    getServerSession.mockResolvedValue({ user: { id: 42 } });
    getRecurringBookingService.mockReturnValue({
      createBooking: vi.fn().mockResolvedValue(mockCreated),
    });
    checkCfTurnstileToken.mockResolvedValue(undefined);
  });

  it('handles request without Cloudflare Turnstile', async () => {
    delete process.env.NEXT_PUBLIC_CLOUDFLARE_USE_TURNSTILE_IN_BOOKER;
    const req = new Request('http://localhost/api/book/recurring-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ some: 'data' }]),
    });
    const res: any = await POST(req);
    const json = await res.json();
    expect(json).toEqual(mockCreated);
    expect(checkCfTurnstileToken).not.toHaveBeenCalled();

    expect(checkRateLimitAndThrowError).toHaveBeenCalledWith({
      rateLimitingType: 'core',
      identifier: `createRecurringBooking:${mockHashedIp}`,
    });

    expect(getRecurringBookingService).toHaveBeenCalled();
    const service = getRecurringBookingService();
    expect(service.createBooking).toHaveBeenCalledWith({
      bookingData: [{ some: 'data' }],
      bookingMeta: {
        userId: 42,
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

  it('invokes Cloudflare Turnstile when enabled', async () => {
    process.env.NEXT_PUBLIC_CLOUDFLARE_USE_TURNSTILE_IN_BOOKER = '1';
    const cfToken = 'token123';
    const req = new Request('http://localhost/api/book/recurring-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ cfToken }]),
    });
    const res: any = await POST(req);
    const json = await res.json();
    expect(json).toEqual(mockCreated);
    expect(checkCfTurnstileToken).toHaveBeenCalledWith({
      token: cfToken,
      remoteIp: mockIp,
    });
  });
});
