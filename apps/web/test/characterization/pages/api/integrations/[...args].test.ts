import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock external dependencies
vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    credential: { findFirst: vi.fn().mockResolvedValue(null) },
  },
}));

vi.mock('@calcom/app-store/_utils/throwIfNotHaveAdminAccessToTeam', () => ({
  __esModule: true,
  throwIfNotHaveAdminAccessToTeam: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@calcom/features/auth/lib/getServerSession', () => ({
  __esModule: true,
  getServerSession: vi.fn().mockResolvedValue({ user: { id: 1 } }),
}));

vi.mock('@calcom/lib/deriveAppDictKeyFromType', () => ({
  __esModule: true,
  deriveAppDictKeyFromType: vi.fn((appName) => appName),
}));

vi.mock('@calcom/lib/http-error', () => ({
  __esModule: true,
  HttpError: class HttpError extends Error {
    statusCode: number;
    constructor({ statusCode, message }: { statusCode: number; message: string }) {
      super(message);
      this.statusCode = statusCode;
    }
  },
}));

// Mock generated app handlers
vi.mock('@calcom/app-store/apps.server.generated', () => ({
  __esModule: true,
  apiHandlers: {
    testApp: {
      testEndpoint: {
        redirect: { url: 'http://example.com', newTab: true },
        createCredential: vi.fn().mockResolvedValue(undefined),
        supportsMultipleInstalls: true,
        appType: 'test',
        slug: 'testApp',
      },
      funcEndpoint: vi.fn().mockImplementation(async (req: any, res: any) => {
        res.status(200).json({ success: true });
      }),
      installEndpoint: {
        supportsMultipleInstalls: false,
        createCredential: vi.fn().mockResolvedValue(undefined),
        appType: 'test',
        slug: 'testApp',
      },
      genericErrorEndpoint: vi.fn().mockImplementation(() => {
        throw new Error('generic failure');
      }),
      weirdEndpoint: vi.fn().mockImplementation(() => {
        throw 'weird';
      }),
    },
  },
}));

// Import the App Router GET handler
import { GET as handler } from '../../../../../app/api/integrations/[...args]/route';

// Helper to invoke the GET handler with args array
async function invoke(argsArray: string[], query: Record<string, any> = {}) {
  const url = new URL('http://localhost/api/integrations/' + argsArray.join('/'));
  Object.entries(query).forEach(([k, v]) => url.searchParams.append(k, String(v)));
  const request: any = { method: 'GET', nextUrl: url, headers: {} } as any;
  const response: Response = await handler(request, { params: { args: argsArray } });
  const json = await response.json();
  return { status: response.status, body: json };
}

// Helper for non‑array args case
async function invokeNonArray(argsValue: any) {
  const url = new URL('http://localhost/api/integrations');
  const request: any = { method: 'GET', nextUrl: url, headers: {} } as any;
  const response: Response = await handler(request, { params: { args: argsValue } });
  const json = await response.json();
  return { status: response.status, body: json };
}

describe('Characterization tests for integrations API (App Router)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 404 when args is not an array', async () => {
    const res = await invokeNonArray('not-array');
    expect(res.status).toBe(404);
    expect(res.body?.message).toBe('API route not found');
  });

  it('returns 404 when no handlers found for app', async () => {
    const { deriveAppDictKeyFromType } = await import('@calcom/lib/deriveAppDictKeyFromType');
    (deriveAppDictKeyFromType as any).mockReturnValueOnce('missingApp');
    const res = await invoke(['missingApp', 'any']);
    expect(res.status).toBe(404);
    expect(res.body?.message).toContain('No handlers found');
  });

  it('executes function handler correctly', async () => {
    const res = await invoke(['testApp', 'funcEndpoint']);
    expect(res.body).toEqual({ success: true });
    expect(res.status).toBe(200);
  });

  it('processes object handler and returns redirect info', async () => {
    const res = await invoke(['testApp', 'testEndpoint'], { teamId: '0' });
    expect(res.body).toEqual({ url: 'http://example.com', newTab: true });
    expect(res.status).toBe(200);
  });

  it('returns 400 when app already installed (supportsMultipleInstalls false)', async () => {
    const { default: prismaMock } = await import('@calcom/prisma');
    prismaMock.credential.findFirst.mockResolvedValue({ id: 1 } as any);
    const res = await invoke(['testApp', 'installEndpoint']);
    expect(res.status).toBe(400);
    expect(res.body?.message).toBe('App is already installed');
  });

  it('returns 401 when user not authenticated (object handler)', async () => {
    const { getServerSession } = await import('@calcom/features/auth/lib/getServerSession');
    (getServerSession as any).mockResolvedValue({}); // no user
    const res = await invoke(['testApp', 'testEndpoint']);
    expect(res.status).toBe(401);
    expect(res.body?.message).toBe('You must be logged in to do this');
  });

  it('returns 400 for generic Error thrown by handler', async () => {
    const res = await invoke(['testApp', 'genericErrorEndpoint']);
    expect(res.status).toBe(400);
    expect(res.body?.message).toBe('generic failure');
  });

  it('returns 404 for non‑Error thrown (weirdEndpoint)', async () => {
    const res = await invoke(['testApp', 'weirdEndpoint']);
    expect(res.status).toBe(404);
    expect(res.body?.message).toBe('API handler not found');
  });
});
