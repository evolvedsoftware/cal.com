import { z } from "zod";
import * as twilio from "@calcom/features/ee/workflows/lib/reminders/providers/twilioProvider";
import { IS_SMS_CREDITS_ENABLED, WEBAPP_URL } from "@calcom/lib/constants";
import { getPublishedOrgIdFromMemberOrTeamId } from "@calcom/lib/getOrgIdFromMemberOrTeamId";
import prisma from "@calcom/prisma";
import { CreditUsageType } from "@calcom/prisma/enums";
import { CreditService } from "@calcom/features/ee/billing/credit-service";

const InputSchema = z.object({
  userId: z
    .string()
    .optional()
    .transform((val) => {
      const num = Number(val);
      return isNaN(num) ? undefined : num;
    }),
  teamId: z
    .string()
    .optional()
    .transform((val) => {
      const num = Number(val);
      return isNaN(num) ? undefined : num;
    }),
  bookingUid: z.string().optional(),
});

/**
 * App Router handler for Twilio webhook status callbacks.
 * Mirrors the legacy pages API implementation.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("x-twilio-signature");
  const baseUrl = `${WEBAPP_URL}/api/twilio/webhook`;
  const url = new URL(request.url);
  const queryParams = url.searchParams.toString();
  const requestUrl = queryParams ? `${baseUrl}?${queryParams}` : baseUrl;

  if (typeof signature !== "string") {
    return new Response("Missing Twilio signature", { status: 401 });
  }

  const bodyText = await request.text();
  const params = JSON.parse(bodyText);

  const isSignatureValid = await twilio.validateWebhookRequest({
    requestUrl,
    signature,
    params,
  });

  if (!isSignatureValid) {
    return new Response("Invalid Twilio signature", { status: 401 });
  }

  const messageStatus = params.MessageStatus;

  if (messageStatus !== "delivered" && messageStatus !== "undelivered") {
    return new Response(`SMS not yet delivered/undelivered`, { status: 200 });
  }

  if (!IS_SMS_CREDITS_ENABLED) {
    return new Response(`SMS credits are not enabled.`, { status: 200 });
  }

  const countryCode = await twilio.getCountryCodeForNumber(params.To);
  const smsSid = params.SmsSid;

  const { userId: parsedUserId, teamId: parsedTeamId, bookingUid: parsedBookingUid } = InputSchema.parse(url.searchParams);

  if (!parsedUserId && !parsedTeamId) {
    return new Response("Team or user id is required", { status: 401 });
  }

  const creditService = new CreditService();

  // US/CA free for teams
  if (countryCode === "US" || countryCode === "CA") {
    let teamIdToCharge = parsedTeamId;
    if (!teamIdToCharge && parsedUserId) {
      const teamMembership = await prisma.membership.findFirst({
        where: {
          userId: parsedUserId,
          accepted: true,
          team: { slug: { not: null } },
        },
        select: { teamId: true },
      });
      teamIdToCharge = teamMembership?.teamId;
    }
    if (teamIdToCharge) {
      await creditService.chargeCredits({
        teamId: teamIdToCharge,
        bookingUid: parsedBookingUid,
        smsSid,
        credits: 0,
        creditFor: CreditUsageType.SMS,
      });
      return new Response(`SMS to US and CA are free for teams. Credits set to 0`, { status: 200 });
    }
  }

  // Determine organization id if applicable
  let orgId: number | undefined;
  if (parsedTeamId) {
    const team = await prisma.team.findUnique({
      where: { id: parsedTeamId },
      select: { isOrganization: true, id: true },
    });
    orgId = team?.isOrganization ? team.id : undefined;
  }

  if (!orgId) {
    orgId = await getPublishedOrgIdFromMemberOrTeamId({
      ...(parsedTeamId ? {} : { memberId: parsedUserId }),
      teamId: parsedTeamId,
    });
  }

  if (orgId) {
    await creditService.chargeCredits({
      teamId: orgId,
      bookingUid: parsedBookingUid,
      smsSid,
      credits: 0,
      creditFor: CreditUsageType.SMS,
    });
    return new Response(`SMS are free for organizations. Credits set to 0`, { status: 200 });
  }

  const { price, numSegments } = await twilio.getMessageInfo(smsSid);
  const credits = price ? creditService.calculateCreditsFromPrice(price) : null;

  const charged = await creditService.chargeCredits({
    credits,
    teamId: parsedTeamId,
    userId: parsedUserId,
    smsSid,
    bookingUid: parsedBookingUid,
    smsSegments: numSegments ?? undefined,
    creditFor: CreditUsageType.SMS,
  });

  if (charged) {
    const target = charged.teamId ? `teamId ${charged.teamId}` : `userId ${charged.userId}`;
    return new Response(
      `Expense log with ${credits ? credits : "no"} credits created for ${target}`,
      { status: 200 }
    );
  }

  return new Response("No team or users found to be charged", { status: 500 });
}

export const GET = POST; // Twilio only sends POST, but expose GET for completeness
