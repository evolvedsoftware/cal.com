// Characterization tests for App Router verify-email route
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
// Mock dependencies
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  prisma: {
    verificationToken: { findFirst: vi.fn(), delete: vi.fn() },
    secondaryEmail: { update: vi.fn(), findUnique: vi.fn() },
    user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  },
}));
vi.mock('@calcom/lib/constants', () => ({ __esModule: true, WEBAPP_URL: 'http://localhost', IS_STRIPE_ENABLED: true }));
vi.mock('@calcom/features/ee/billing/di/containers/Billing', () => ({ __esModule: true, getBillingProviderService: vi.fn(() => ({ updateCustomer: vi.fn() })) }));
vi.mock('@calcom/features/ee/organizations/di/OrganizationRepository.container', () => ({ __esModule: true, getOrganizationRepository: vi.fn(() => ({ findUniqueNonPlatformOrgsByMatchingAutoAcceptEmail: vi.fn() })) }));
vi.mock('@calcom/features/onboarding/lib/onboarding-path.service', () => ({ __esModule: true, OnboardingPathService: { getGettingStartedPath: vi.fn(() => '/getting-started') } }));
vi.mock('@calcom/trpc/server/routers/viewer/teams/inviteMember/inviteMember.handler', () => ({ __esModule: true, inviteMembersWithNoInviterPermissionCheck: vi.fn() }));
vi.mock('@calcom/prisma/enums', () => ({ __esModule: true, MembershipRole: { MEMBER: 'MEMBER' }, CreationSource: { WEBAPP: 'WEBAPP' } }));
vi.mock('@calcom/prisma/zod-utils', () => ({ __esModule: true, userMetadata: { parse: vi.fn() } }));
let dayjsIsBefore = false;
vi.mock('@calcom/dayjs', () => ({ __esModule: true, default: (d?: any) => ({ isBefore: () => dayjsIsBefore }) }));

import { GET } from './route';


let prisma: any;

beforeAll(async () => {
  const prismaMod = await import('@calcom/prisma');
  prisma = prismaMod.prisma;
});

beforeEach(() => {
  vi.resetAllMocks();
  dayjsIsBefore = false;
});


function makeRequest(token: string) {
  return new Request(`http://localhost/api/auth/verify-email?token=${token}`);
}

describe('App Router verify-email GET', () => {
  it('returns 401 when token not found', async () => {
    prisma.verificationToken.findFirst.mockResolvedValueOnce(null);
    const res = await GET(makeRequest('missing'));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toMatchObject({ message: 'No token found' });
  });

  it('returns 401 when token expired', async () => {
    prisma.verificationToken.findFirst.mockResolvedValueOnce({ token: 't', expires: new Date(0), identifier: 'u@example.com' });
    dayjsIsBefore = true;
    const res = await GET(makeRequest('t'));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toMatchObject({ message: 'Token expired' });
  });

  it('handles secondary email verification and redirects', async () => {
    prisma.verificationToken.findFirst.mockResolvedValueOnce({ token: 't', expires: new Date(Date.now() + 10000), identifier: 'sec@example.com', secondaryEmailId: 1, id: 10 });
    prisma.secondaryEmail.update.mockResolvedValueOnce({});
    prisma.verificationToken.delete.mockResolvedValueOnce({});
    const res = await GET(makeRequest('t'));
    expect(res.status).toBe(307); // NextResponse.redirect uses 307
    expect(res.headers.get('location')).toBe('http://localhost/settings/my-account/profile');
  });

  // Additional tests for email change and default flow can be added similarly
});

  it('returns 401 when email change collides with existing user', async () => {
    prisma.verificationToken.findFirst.mockResolvedValueOnce({ token: 't', expires: new Date(Date.now() + 10000), identifier: 'old@example.com', id: 1 });
    const user = { id: 10, email: 'old@example.com', metadata: {}, completedOnboarding: true };
    prisma.user.findFirst.mockResolvedValueOnce(user);
    // mock metadata parse to indicate email change waiting
    const { userMetadata } = await import('@calcom/prisma/zod-utils');
    userMetadata.parse.mockReturnValue({ emailChangeWaitingForVerification: 'new@example.com' });
    // existing user with new email
    prisma.user.findUnique.mockResolvedValueOnce({ id: 99 });
    const res = await GET(makeRequest('t'));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toMatchObject({ message: 'A User already exists with this email' });
  });

  it('returns 401 when email change collides with existing secondary email of another user', async () => {
    prisma.verificationToken.findFirst.mockResolvedValueOnce({ token: 't', expires: new Date(Date.now() + 10000), identifier: 'old@example.com', id: 1 });
    const user = { id: 10, email: 'old@example.com', metadata: {}, completedOnboarding: true };
    prisma.user.findFirst.mockResolvedValueOnce(user);
    const { userMetadata } = await import('@calcom/prisma/zod-utils');
    userMetadata.parse.mockReturnValue({ emailChangeWaitingForVerification: 'new@example.com' });
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.secondaryEmail.findUnique.mockResolvedValueOnce({ id: 20, userId: 99 }); // different user
    const res = await GET(makeRequest('t'));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toMatchObject({ message: 'A User already exists with this email' });
  });

  it('successfully changes email when no conflicts', async () => {
    prisma.verificationToken.findFirst.mockResolvedValueOnce({ token: 't', expires: new Date(Date.now() + 10000), identifier: 'old@example.com', id: 1 });
    const user = { id: 10, email: 'old@example.com', metadata: {}, completedOnboarding: true };
    prisma.user.findFirst.mockResolvedValueOnce(user);
    const { userMetadata } = await import('@calcom/prisma/zod-utils');
    userMetadata.parse.mockReturnValue({ emailChangeWaitingForVerification: 'new@example.com' });
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.secondaryEmail.findUnique.mockResolvedValueOnce(null);
    prisma.user.update.mockResolvedValueOnce({});
    prisma.verificationToken.delete.mockResolvedValueOnce({});
    const res = await GET(makeRequest('t'));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({ updatedEmail: 'new@example.com' });
  });

  it('simple verification redirects to event-types when onboarding completed', async () => {
    prisma.verificationToken.findFirst.mockResolvedValueOnce({ token: 't', expires: new Date(Date.now() + 10000), identifier: 'user@example.com', id: 1 });
    const user = { id: 10, email: 'user@example.com', metadata: {}, completedOnboarding: true, emailVerified: null };
    prisma.user.findFirst.mockResolvedValueOnce(user);
    prisma.user.update.mockResolvedValueOnce({});
    // mock moveUserToMatchingOrg does nothing
    const { moveUserToMatchingOrg } = await import('../../../../../../apps/web/app/api/auth/verify-email/route');
    // we can't easily mock internal function, but it will call inviteMembers... which are mocked.
    const res = await GET(makeRequest('t'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost/event-types');
  });

