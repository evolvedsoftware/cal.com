import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '@calcom/features/auth/lib/getServerSession';
import { getRegularBookingService } from '@calcom/features/bookings/di/RegularBookingService.container';
import { BotDetectionService } from '@calcom/features/bot-detection';
import { EventTypeRepository } from '@calcom/features/eventtypes/repositories/eventTypeRepository';
import { FeaturesRepository } from '@calcom/features/flags/features.repository';
import { checkRateLimitAndThrowError } from '@calcom/lib/checkRateLimitAndThrowError';
import getIP from '@calcom/lib/getIP';
import { piiHasher } from '@calcom/lib/server/PiiHasher';
import { checkCfTurnstileToken } from '@calcom/lib/server/checkCfTurnstileToken';
import { prisma } from '@calcom/prisma';
import { CreationSource } from '@calcom/prisma/enums';
import type { TraceContext } from '@calcom/lib/tracing';

/**
 * POST handler for creating a booking event.
 * Mirrors the logic from the legacy pages API route.
 */
export async function POST(req: NextRequest) {
  // Extract IP
  const userIp = getIP(req as any);

  // Parse JSON body
  const body = (await req.json()) as any;

  // Cloudflare Turnstile check if enabled
  if (process.env.NEXT_PUBLIC_CLOUDFLARE_USE_TURNSTILE_IN_BOOKER === '1') {
    await checkCfTurnstileToken({
      token: body["cfToken"] as string,
      remoteIp: userIp,
    });
  }

  // Bot detection setup
  const featuresRepository = new FeaturesRepository(prisma);
  const eventTypeRepository = new EventTypeRepository(prisma);
  const botDetectionService = new BotDetectionService(featuresRepository, eventTypeRepository);

  await botDetectionService.checkBotDetection({
    eventTypeId: body.eventTypeId,
    headers: req.headers,
  });

  // Rate limiting
  await checkRateLimitAndThrowError({
    rateLimitingType: "core",
    identifier: `createBooking:${piiHasher.hash(userIp)}`,
  });

  // Session
  const session = await getServerSession({ req: req as any });

  // Append creation source
  body.creationSource = CreationSource.WEBAPP;

  const regularBookingService = getRegularBookingService();
  const booking = await regularBookingService.createBooking({
    bookingData: body,
    bookingMeta: {
      userId: session?.user?.id || -1,
      hostname: req.headers.get('host') ?? "",
      forcedSlug: req.headers.get('x-cal-force-slug') ?? undefined,
      traceContext: { dummy: true } as unknown as TraceContext,
      impersonatedByUserUuid: session?.user?.impersonatedBy?.uuid,
    },
  });

  return NextResponse.json(booking);
}
