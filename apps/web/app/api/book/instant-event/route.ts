import { NextResponse } from "next/server";

import { getServerSession } from "@calcom/features/auth/lib/getServerSession";
import { getInstantBookingCreateService } from "@calcom/features/bookings/di/InstantBookingCreateService.container";
import { checkRateLimitAndThrowError } from "@calcom/lib/checkRateLimitAndThrowError";
import getIP from "@calcom/lib/getIP";
import { piiHasher } from "@calcom/lib/server/PiiHasher";
import { CreationSource } from "@calcom/prisma/enums";

/**
 * Shared handler for both GET and POST requests.
 * The original pages router implementation expected a NextApiRequest with a body.
 * In the App Router we receive a native Request object, so we need to parse the JSON body
 * manually and adapt the utilities that expect a request‑like object.
 */
async function handler(request: Request) {
  // getIP works with the request object (it reads headers). Cast to any to satisfy its type.
  const userIp = getIP(request as any);

  await checkRateLimitAndThrowError({
    rateLimitingType: "instantMeeting",
    identifier: `instant.event-${piiHasher.hash(userIp)}`,
  });

  // The auth helper expects an object with a `req` property. Provide the native request.
  const session = await getServerSession({ req: request as any });
  const userId = session?.user?.id ?? -1;

  // Parse JSON body – for GET requests this will be an empty object.
  let body: any = {};
  try {
    body = await request.clone().json();
  } catch {
    // ignore parsing errors; keep body as empty object.
  }

  // Attach required fields.
  body.creationSource = CreationSource.WEBAPP;
  // The original handler also attached userId to the request object, but the service
  // only uses the body, so we keep the same shape.
  // If downstream code expects `userId` on the request, it can be added here as needed.

  const instantBookingService = getInstantBookingCreateService();
  const booking = await instantBookingService.createBooking({
    bookingData: body,
  });

  return NextResponse.json(booking);
}

export async function GET(request: Request) {
  return handler(request);
}

export async function POST(request: Request) {
  return handler(request);
}
