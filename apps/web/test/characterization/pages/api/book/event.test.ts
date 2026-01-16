import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../utils';

// Mock dependencies
import getIP from '@calcom/lib/getIP';
import { piiHasher } from '@calcom/lib/server/PiiHasher';
import { checkRateLimitAndThrowError } from '@calcom/lib/checkRateLimitAndThrowError';
import { getServerSession } from '@calcom/features/auth/lib/getServerSession';
import { getRegularBookingService } from '@calcom/features/bookings/di/RegularBookingService.container';
import { checkCfTurnstileToken } from '@calcom/lib/server/checkCfTurnstileToken';
import { BotDetectionService } from '@calcom/features/bot-detection';
import { EventTypeRepository } from '@calcom/features/eventtypes/repositories/eventTypeRepository';
import { FeaturesRepository } from '@calcom/features/flags/features.repository';


vi.mock('@calcom/lib/getIP', () => ({ __esModule: true, default: vi.fn() }));
vi.mock('@calcom/lib/server/PiiHasher', () => ({ __esModule: true, piiHasher: { hash: vi.fn() } }));
vi.mock('@calcom/lib/checkRateLimitAndThrowError', () => ({ __esModule: true, checkRateLimitAndThrowError: vi.fn() }));
vi.mock('@calcom/features/auth/lib/getServerSession', () => ({ __esModule: true, getServerSession: vi.fn() }));
vi.mock('@calcom/features/bookings/di/RegularBookingService.container', () => ({ __esModule: true, getRegularBookingService: vi.fn() }));
vi.mock('@calcom/lib/server/checkCfTurnstileToken', () => ({ __esModule: true, checkCfTurnstileToken: vi.fn() }));
let botDetectionInstance;
vi.mock('@calcom/features/bot-detection', () => ({ __esModule: true, BotDetectionService: class { constructor() { botDetectionInstance = this; } checkBotDetection = vi.fn().mockResolvedValue(undefined); } }));
vi.mock('@calcom/features/eventtypes/repositories/eventTypeRepository', () => ({ __esModule: true, EventTypeRepository: class { constructor() {} } }));
vi.mock('@calcom/features/flags/features.repository', () => ({ __esModule: true, FeaturesRepository: class { constructor() {} } }));
vi.mock('@calcom/prisma', () => ({ __esModule: true, prisma: {} }));
vi.mock('@calcom/prisma/enums', () => ({ __esModule: true, CreationSource: { WEBAPP: 'WEBAPP' } }));

const mockIp = '1.2.3.4';
const mockHashedIp = 'hashedIp';
const mockCreated = { id: 123, uid: 'test' };
const mockSession = { user: { id: 42 } };

describe('Characterization test for pages/api/book/event.ts', () => {
  let handler: any;
  const isAppRouter = process.env.USE_APP_ROUTER === 'true';

  beforeAll(async () => {
    if (process.env.USE_APP_ROUTER === 'true') {
      const mod = await import('../../../../../app/api/book/event/route');
      handler = mod.POST || mod.default;
    } else {
      const mod = await import('../../../../../pages/api/book/event');
      handler = mod.default;
    }
  });

  beforeEach(() => {
    vi.resetAllMocks();
    // Setup default mock returns
    (getIP as any).mockReturnValue(mockIp);
    (piiHasher.hash as any).mockReturnValue(mockHashedIp);
    (checkRateLimitAndThrowError as any).mockResolvedValue(undefined);
    (getServerSession as any).mockResolvedValue(mockSession);
    (checkCfTurnstileToken as any).mockResolvedValue(undefined);
    // BotDetectionService mock instance is provided by the class mock above; no further setup needed.
    // Repositories are class constructors; no additional mocking required.
    // Regular booking service mock
    (getRegularBookingService as any).mockReturnValue({
      createBooking: vi.fn().mockResolvedValue(mockCreated),
    });
  });

  it('handles POST request without Cloudflare Turnstile', async () => {
    delete process.env.NEXT_PUBLIC_CLOUDFLARE_USE_TURNSTILE_IN_BOOKER;
    const reqBody = { eventTypeId: 10, some: 'data' };
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: reqBody,
      headers: { host: 'localhost', 'x-cal-force-slug': 'slug123' },
    });
    expect(res.body).toEqual(mockCreated);
    // Turnstile should not be called
    expect(checkCfTurnstileToken).not.toHaveBeenCalled();
    // Bot detection called with correct args
    const botInstance = botDetectionInstance;
    expect(botInstance.checkBotDetection).toHaveBeenCalledWith({
      eventTypeId: reqBody.eventTypeId,
      headers: expect.any(Object),
    });
    // Rate limit called with hashed IP
    expect(checkRateLimitAndThrowError).toHaveBeenCalledWith({
      rateLimitingType: 'core',
      identifier: `createBooking:${mockHashedIp}`,
    });
    // Booking service called with correct meta
    const bookingService = (getRegularBookingService as any).mock.results[0].value;
    expect(bookingService.createBooking).toHaveBeenCalledWith({
      bookingData: { ...reqBody, creationSource: 'WEBAPP' },
      bookingMeta: expect.objectContaining({
        userId: mockSession.user.id,
        hostname: 'localhost',
        forcedSlug: 'slug123',
        traceContext: expect.any(Object),
        impersonatedByUserUuid: undefined,
      }),
    });
  });

  it('handles POST request with Cloudflare Turnstile', async () => {
    process.env.NEXT_PUBLIC_CLOUDFLARE_USE_TURNSTILE_IN_BOOKER = '1';
    const cfToken = 'token123';
    const reqBody = { eventTypeId: 20, cfToken };
    const res: any = await invokeHandler(handler, {
      type: isAppRouter ? 'app' : 'pages',
      method: 'POST',
      query: {},
      body: reqBody,
      headers: {},
    });
    expect(res.body).toEqual(mockCreated);
    expect(checkCfTurnstileToken).toHaveBeenCalledWith({
      token: cfToken,
      remoteIp: mockIp,
    });
  });
});
