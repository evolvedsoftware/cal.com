// App Router version of verify-email API
import { NextResponse } from "next/server";
import { z } from "zod";

import dayjs from "@calcom/dayjs";
import { getBillingProviderService } from "@calcom/features/ee/billing/di/containers/Billing";
import { getOrganizationRepository } from "@calcom/features/ee/organizations/di/OrganizationRepository.container";
import { OnboardingPathService } from "@calcom/features/onboarding/lib/onboarding-path.service";
import { WEBAPP_URL, IS_STRIPE_ENABLED } from "@calcom/lib/constants";
import { prisma } from "@calcom/prisma";
import { MembershipRole } from "@calcom/prisma/enums";
import { CreationSource } from "@calcom/prisma/enums";
import { userMetadata } from "@calcom/prisma/zod-utils";
import { inviteMembersWithNoInviterPermissionCheck } from "@calcom/trpc/server/routers/viewer/teams/inviteMember/inviteMember.handler";

const verifySchema = z.object({
  token: z.string(),
});

const USER_ALREADY_EXISTING_MESSAGE = "A User already exists with this email";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const parsed = verifySchema.safeParse({ token });
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid token" }, { status: 400 });
  }

  const foundToken = await prisma.verificationToken.findFirst({
    where: { token },
  });

  if (!foundToken) {
    return NextResponse.json({ message: "No token found" }, { status: 401 });
  }

  if (dayjs(foundToken?.expires).isBefore(dayjs())) {
    return NextResponse.json({ message: "Token expired" }, { status: 401 });
  }

  // Secondary email verification flow
  if (foundToken?.secondaryEmailId) {
    await prisma.secondaryEmail.update({
      where: {
        id: foundToken.secondaryEmailId,
        email: foundToken?.identifier,
      },
      data: { emailVerified: new Date() },
    });
    await cleanUpVerificationTokens(foundToken.id);
    return NextResponse.redirect(`${WEBAPP_URL}/settings/my-account/profile`);
  }

  const user = await prisma.user.findFirst({
    where: { email: foundToken?.identifier },
  });

  if (!user) {
    return NextResponse.json({ message: "Cannot find a user attached to this token" }, { status: 401 });
  }

  const userMetadataParsed = userMetadata.parse(user.metadata);
  if (userMetadataParsed?.emailChangeWaitingForVerification) {
    // Ensure new email not already used by another user
    const existingUser = await prisma.user.findUnique({
      where: { email: userMetadataParsed?.emailChangeWaitingForVerification },
      select: { id: true },
    });
    if (existingUser) {
      return NextResponse.json({ message: USER_ALREADY_EXISTING_MESSAGE }, { status: 401 });
    }
    // Ensure not used as secondary email by another user
    const existingSecondaryUser = await prisma.secondaryEmail.findUnique({
      where: { email: userMetadataParsed?.emailChangeWaitingForVerification },
      select: { id: true, userId: true },
    });
    if (existingSecondaryUser && existingSecondaryUser.userId !== user.id) {
      return NextResponse.json({ message: USER_ALREADY_EXISTING_MESSAGE }, { status: 401 });
    }

    const oldEmail = user.email;
    const updatedEmail = userMetadataParsed.emailChangeWaitingForVerification;
    delete userMetadataParsed.emailChangeWaitingForVerification;

    await prisma.user.update({
      where: { id: user.id },
      data: { email: updatedEmail, metadata: userMetadataParsed },
    });

    if (IS_STRIPE_ENABLED && userMetadataParsed.stripeCustomerId) {
      const billingService = getBillingProviderService();
      await billingService.updateCustomer({
        customerId: userMetadataParsed.stripeCustomerId,
        email: updatedEmail,
      });
    }

    // Swap emails if secondary email belongs to same user
    if (existingSecondaryUser?.userId === user.id) {
      await prisma.secondaryEmail.update({
        where: { id: existingSecondaryUser.id, userId: user.id },
        data: { email: oldEmail, emailVerified: user.emailVerified },
      });
    }

    await cleanUpVerificationTokens(foundToken.id);
    return NextResponse.json({ updatedEmail });
  }

  // Simple verification flow
  await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: new Date() },
  });

  const hasCompletedOnboarding = user.completedOnboarding;
  await moveUserToMatchingOrg({ email: user.email });
  const gettingStartedPath = await OnboardingPathService.getGettingStartedPath(prisma);
  const redirectPath = `${WEBAPP_URL}${hasCompletedOnboarding ? "/event-types" : gettingStartedPath}`;
  return NextResponse.redirect(redirectPath);
}

export async function moveUserToMatchingOrg({ email }: { email: string }) {
  const organizationRepository = getOrganizationRepository();
  const org = await organizationRepository.findUniqueNonPlatformOrgsByMatchingAutoAcceptEmail({ email });
  if (!org) return;
  await inviteMembersWithNoInviterPermissionCheck({
    inviterName: null,
    teamId: org.id,
    language: "en",
    creationSource: CreationSource.WEBAPP,
    invitations: [{ usernameOrEmail: email, role: MembershipRole.MEMBER }],
    orgSlug: org.slug || org.requestedSlug,
  });
}

export async function cleanUpVerificationTokens(id: number) {
  await prisma.verificationToken.delete({ where: { id } });
}
