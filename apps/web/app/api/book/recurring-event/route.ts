import { NextResponse } from 'next/server';
import { getServerSession } from '@calcom/features/auth/lib/getServerSession';
import { getRecurringBookingService } from '@calcom/features/bookings/di/RecurringBookingService.container';
import type { BookingResponse } from '@calcom/features/bookings/types';
import { checkRateLimitAndThrowError } from '@calcom/lib/checkRateLimitAndThrowError';
import getIP from '@calcom/lib/getIP';
import { piiHasher } from '@calcom/lib/server/PiiHasher';
import { checkCfTurnstileToken } from '@calcom/lib/server/checkCfTurnstileToken';

/**
 * App Router handler for recurring event booking.
 * Mirrors the logic from the pages API version.
 */
export async function POST(request: Request) {
  // Extract IP address
  const userIp = getIP(request);

  // Cloudflare Turnstile check if enabled
  if (process.env.NEXT_PUBLIC_CLOUDFLARE_USE_TURNSTILE_IN_BOOKER === '1') {
    const body = await request.clone().json();
    await checkCfTurnstileToken({
      token: body[0]?.cfToken as string,
      remoteIp: userIp,
    });
  }

  // Rate limiting
  await checkRateLimitAndThrowError({
    rateLimitingType: 'core',
    identifier: `createRecurringBooking:${piiHasher.hash(userIp)}`,
  });

  // Session (cast request to any for compatibility)
  const session = await getServerSession({ req: request as any });

  const recurringBookingService = getRecurringBookingService();
  const bookingData = await request.clone().json();

  const createdBookings: BookingResponse[] = await recurringBookingService.createBooking({
    bookingData,
    bookingMeta: {
      userId: session?.user?.id || -1,
      // Platform meta may be attached to the request object in custom middleware
      platformClientId: (request as any).platformClientId,
      platformCancelUrl: (request as any).platformCancelUrl,
      platformBookingUrl: (request as any).platformBookingUrl,
      platformRescheduleUrl: (request as any).platformRescheduleUrl,
      platformBookingLocation: (request as any).platformBookingLocation,
      noEmail: (request as any).noEmail,
    },
    creationSource: 'WEBAPP',
  });

  return NextResponse.json(createdBookings);
}

// Export GET as not implemented (fallback to POST behavior if needed)
export const GET = POST;
