import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import { invokeHandler } from '../../../../utils';
// Handler will be imported dynamically in beforeAll

import getIP from '@calcom/lib/getIP';
import { piiHasher } from '@calcom/lib/server/PiiHasher';
// Mock dependencies
import { checkRateLimitAndThrowError } from '@calcom/lib/checkRateLimitAndThrowError';
import { getServerSession } from '@calcom/features/auth/lib/getServerSession';
import { getInstantBookingCreateService } from '@calcom/features/bookings/di/InstantBookingCreateService.container';


// getInstantBookingCreateService will be required via relative path

// getInstantBookingCreateService will be required from mocked module
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    verificationToken: { findFirst: vi.fn(), delete: vi.fn() },
  },
}));
vi.mock('@calcom/features/auth/lib/getServerSession', () => ({
  __esModule: true,
  getServerSession: vi.fn(),
}));
vi.mock('@calcom/features/bookings/di/InstantBookingCreateService.container', () => ({
  __esModule: true,
  getInstantBookingCreateService: vi.fn(),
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

const mockCreated = { id: 1, uid: 'test' };
const mockIp = '1.2.3.4';
const mockHashedIp = 'hashedIp';

describe('Characterization test for pages/api/book/instant-event.ts', () => {
  let handlerFn: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    const mod = await import('../../../../../pages/api/book/instant-event');
    handlerFn = mod.handler;
  });

  beforeEach(() => {
    vi.resetAllMocks();
    getIP.mockReturnValue(mockIp);
    piiHasher.hash.mockReturnValue(mockHashedIp);
    checkRateLimitAndThrowError.mockResolvedValue(undefined);
    // Mock session and booking service
    getServerSession.mockResolvedValue({ user: { id: 42 } });
    getInstantBookingCreateService.mockReturnValue({
      createBooking: vi.fn().mockResolvedValue(mockCreated),
    });
  });

  it('handles POST request and creates instant booking', async () => {
    const reqBody = { some: 'data' };
    const res: any = await invokeHandler(handlerFn, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: reqBody,
    });
    expect(res.body).toEqual(mockCreated);
    // Verify mocks called correctly
    expect(checkRateLimitAndThrowError).toHaveBeenCalledWith({
      rateLimitingType: 'instantMeeting',
      identifier: `instant.event-${mockHashedIp}`,
    });
    expect(getInstantBookingCreateService).toHaveBeenCalled();
    const service = getInstantBookingCreateService();
    expect(service.createBooking).toHaveBeenCalledWith({ bookingData: { ...reqBody, creationSource: 'WEBAPP' } });
    expect(getServerSession).toHaveBeenCalled();
  });
});
