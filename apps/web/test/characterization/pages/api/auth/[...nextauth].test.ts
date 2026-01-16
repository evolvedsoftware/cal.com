// Characterization tests for NextAuth handler
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';

// Mock NextAuth to simply respond with status 200 and echo options
vi.mock('next-auth', () => ({
  __esModule: true,
  default: vi.fn((req: any, res: any, options: any) => {
    // Simulate NextAuth handling by returning a JSON response
    res.status(200).json({ ok: true, options });
    return Promise.resolve();
  }),
}));

// Mock getOptions to return a simple object indicating it was called
vi.mock('@calcom/features/auth/lib/next-auth-options', () => ({
  __esModule: true,
  getOptions: vi.fn((params: any) => ({ mocked: true, ...params })),
}));

// Mock tracking utility
vi.mock('@calcom/lib/tracking', () => ({
  __esModule: true,
  getTrackingFromCookies: vi.fn((cookies: any) => ({ tracking: 'data', cookies })),
}));

let handler: any;

beforeAll(async () => {
  const mod = await import('../../../../../pages/api/auth/[...nextauth]');
  handler = mod.default;
});

beforeEach(() => {
  vi.resetAllMocks();
});

import { invokeHandler } from '../../../../utils';

describe('NextAuth handler characterization', () => {
  it('responds with 200 and ok true', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
      body: {},
      cookies: { dub_id: 'dub123', dclid: 'dclid456' },
    });
    expect(res.status).toBe(200);
    const json = res.body;
    expect(json.ok).toBe(true);
    expect(json.options.mocked).toBe(true);
    expect(json.options.getDubId()).toBe('dub123');
    expect(json.options.getTrackingData()).toEqual({ tracking: 'data', cookies: { dub_id: 'dub123', dclid: 'dclid456' } });
  });
});

  it('responds with 200 and ok true when only dclid cookie is present', async () => {
    const res = await invokeHandler(handler, {
      type: 'pages',
      method: 'GET',
      query: {},
      body: {},
      cookies: { dclid: 'dclidOnly' },
    });
    expect(res.status).toBe(200);
    const json = res.body;
    expect(json.ok).toBe(true);
    expect(json.options.mocked).toBe(true);
    // getDubId should return dclid since dub_id missing
    expect(json.options.getDubId()).toBe('dclidOnly');
    expect(json.options.getTrackingData()).toEqual({ tracking: 'data', cookies: { dclid: 'dclidOnly' } });
  });

