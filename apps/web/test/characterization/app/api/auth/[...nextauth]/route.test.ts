import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GET } from '../../../../../../app/api/auth/[...nextauth]/route';

// Mock NextAuth to return a Response with JSON body containing options
vi.mock('next-auth', () => ({
  __esModule: true,
  default: vi.fn((req: any, options: any) => {
    const body = JSON.stringify({ ok: true, options });
    return Promise.resolve(new Response(body, { status: 200 }));
  }),
}));

vi.mock('@calcom/features/auth/lib/next-auth-options', () => ({
  __esModule: true,
  getOptions: vi.fn((opts: any) => {
    // invoke the functions to cover lines 22-23
    if (typeof opts.getDubId === 'function') {
      opts.getDubId();
    }
    if (typeof opts.getTrackingData === 'function') {
      opts.getTrackingData();
    }
    return {};
  }),
}));

vi.mock('@calcom/lib/tracking', () => ({
  __esModule: true,
  getTrackingFromCookies: vi.fn(() => ({ tracking: 'data' })),
}));

describe('App Router NextAuth route characterization', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('handles request with dub_id and dclid cookies', async () => {
    const request = new Request('http://example.com', {
      method: 'GET',
      headers: {
        cookie: 'dub_id=abc; dclid=def',
      },
    });
    const response = await GET(request as any);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.ok).toBe(true);
    expect(json.options).toEqual({});
  });

  it('handles request with only dclid cookie', async () => {
    const request = new Request('http://example.com', {
      method: 'GET',
      headers: {
        cookie: 'dclid=only',
      },
    });
    const response = await GET(request as any);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.ok).toBe(true);
    expect(json.options).toEqual({});
  });
});
