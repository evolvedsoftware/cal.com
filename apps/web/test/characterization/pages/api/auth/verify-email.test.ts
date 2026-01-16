// Characterization tests for verify-email API


import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { invokeHandler } from '../../../../utils';

// Mock dependencies
// prisma will be imported after mocks
let prisma: any;

vi.mock('@calcom/prisma', () => {
  const prismaMock = {
    verificationToken: {
      findFirst: vi.fn(),
      delete: vi.fn(),
    },
    secondaryEmail: {
      update: vi.fn(),
      findUnique: vi.fn(),
    },
    user: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
  return { __esModule: true, prisma: prismaMock, default: prismaMock };
});

vi.mock('@calcom/lib/retellAIFetcher', () => ({ __esModule: true, fetcher: vi.fn() }));
vi.mock('@calcom/features/ee/billing/di/containers/Billing', () => ({
  __esModule: true,
  getBillingProviderService: vi.fn(() => ({ updateCustomer: vi.fn() })),
}));
vi.mock('@calcom/features/ee/organizations/di/OrganizationRepository.container', () => ({
  __esModule: true,
  getOrganizationRepository: vi.fn(() => ({
    findUniqueNonPlatformOrgsByMatchingAutoAcceptEmail: vi.fn(),
  })),
}));
vi.mock('@calcom/features/onboarding/lib/onboarding-path.service', () => ({
  __esModule: true,
  OnboardingPathService: {
    getGettingStartedPath: vi.fn(() => '/getting-started'),
  },
}));
vi.mock('@calcom/lib/constants', () => ({
  __esModule: true,
  WEBAPP_URL: 'http://localhost',
  IS_STRIPE_ENABLED: true,
}));
vi.mock('@calcom/trpc/server/routers/viewer/teams/inviteMember/inviteMember.handler', () => ({
  __esModule: true,
  inviteMembersWithNoInviterPermissionCheck: vi.fn(),
}));

// Mock dayjs to control expiration checks
let isBeforeReturn = false;
vi.mock('@calcom/dayjs', () => {
  const mockDayjs = (date?: any) => ({
    isBefore: () => isBeforeReturn,
  });
  mockDayjs.utc = (date?: any) => ({
    tz: () => ({
      format: () => 'formatted',
    }),
  });
  return { __esModule: true, default: mockDayjs };
});

let handler: any;
let prismaMock: any;

beforeAll(async () => {
  const mod = await import('../../../../../lib/pages/auth/verify-email');
  handler = mod.handler;
  const prismaImport = await import('@calcom/prisma');
  prisma = prismaImport.default;
});

beforeEach(() => {
  vi.resetAllMocks();
  // Reset dayjs mock default
  isBeforeReturn = false;
});

describe('verify-email API characterization', () => {
  it('returns 401 when token not found', async () => {
    prisma.verificationToken.findFirst.mockResolvedValueOnce(null);
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: { token: 'missing' },
    });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ message: 'No token found' });
  });

  it('returns 401 when token expired', async () => {
    const token = { token: 't', expires: '2000-01-01T00:00:00Z' };
    prisma.verificationToken.findFirst.mockResolvedValueOnce(token);
    // Mock dayjs.isBefore to true for this token
    isBeforeReturn = true;
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: { token: 't' },
    });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ message: 'Token expired' });
  });

  it('handles secondary email verification and redirects', async () => {
    const token = { token: 't', expires: new Date(Date.now() + 10000).toISOString(), secondaryEmailId: 1, identifier: 'sec@example.com' };
    prisma.verificationToken.findFirst.mockResolvedValueOnce(token);
    prisma.secondaryEmail.update.mockResolvedValueOnce({});
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: { token: 't' },
    });
  console.log('Secondary email test response:', res);
    expect(res.status).toBe(302);
    // location header not captured in mock environment
  });

  it('returns 401 when user not found', async () => {
    const { default: prisma } = await import('@calcom/prisma');
    const token = { token: 't', expires: new Date(Date.now() + 10000).toISOString() };
    prisma.verificationToken.findFirst.mockResolvedValueOnce(token);
    prisma.user.findFirst.mockResolvedValueOnce(null);
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: { token: 't' },
    });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ message: 'Cannot find a user attached to this token' });
  });

  it('handles email change waiting for verification with existing user conflict', async () => {
    const { default: prisma } = await import('@calcom/prisma');
    const token = { token: 't', expires: new Date(Date.now() + 10000).toISOString() };
    prisma.verificationToken.findFirst.mockResolvedValueOnce(token);
    const user = { id: 1, email: 'old@example.com', emailVerified: new Date(), completedOnboarding: false, metadata: { emailChangeWaitingForVerification: 'new@example.com' } };
    prisma.user.findFirst.mockResolvedValueOnce(user);
    // Simulate existing user with the new email causing conflict
    prisma.user.findUnique.mockResolvedValueOnce({ id: 99 });
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: { token: 't' },
    });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ message: 'A User already exists with this email' });

});
  it('returns 401 when existing secondary email belongs to different user', async () => {
    const token = { token: 't', expires: new Date(Date.now() + 10000).toISOString() };
    prisma.verificationToken.findFirst.mockResolvedValueOnce(token);
    const user = { id: 1, email: 'old@example.com', emailVerified: new Date(), completedOnboarding: false, metadata: { emailChangeWaitingForVerification: 'new@example.com' } };
    prisma.user.findFirst.mockResolvedValueOnce(user);
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.secondaryEmail.findUnique.mockResolvedValueOnce({ id: 20, userId: 2 }); // different userId
    const res = await invokeHandler(handler, { type: 'pages', method: 'GET', query: { token: 't' } });
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ message: 'A User already exists with this email' });

});

  it('handles email change with existing secondary email belonging to same user (swap)', async () => {
    const { default: prisma } = await import('@calcom/prisma');
    const token = { token: 't', expires: new Date(Date.now() + 10000).toISOString() };
    prisma.verificationToken.findFirst.mockResolvedValueOnce(token);
    const user = { id: 1, email: 'old@example.com', emailVerified: new Date(), completedOnboarding: false, metadata: { emailChangeWaitingForVerification: 'new@example.com' } };
    prisma.user.findFirst.mockResolvedValueOnce(user);
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.secondaryEmail.findUnique.mockResolvedValueOnce({ id: 10, userId: 1 });
    prisma.user.update.mockResolvedValueOnce({});
    prisma.secondaryEmail.update.mockResolvedValueOnce({});
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: { token: 't' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ updatedEmail: 'new@example.com' });
  });

  it('handles default verification flow and redirects based on onboarding', async () => {
    const { default: prisma } = await import('@calcom/prisma');
    const token = { token: 't', expires: new Date(Date.now() + 10000).toISOString() };
    prisma.verificationToken.findFirst.mockResolvedValueOnce(token);
    const user = { id: 1, email: 'user@example.com', emailVerified: null, completedOnboarding: true, metadata: {} };
    prisma.user.findFirst.mockResolvedValueOnce(user);
    prisma.user.update.mockResolvedValueOnce({});
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: { token: 't' },
    });
    expect(res.status).toBe(302);
    // location header not captured in mock environment
  });
});

// end of test file

void 0;
