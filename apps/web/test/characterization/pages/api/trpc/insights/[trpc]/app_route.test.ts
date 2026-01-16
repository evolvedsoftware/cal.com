import { describe, it, expect, beforeAll, vi } from 'vitest';
import { GET, POST } from '../../../../../../../app/api/trpc/insights/[trpc]/route';

// Mock the underlying handler used by the route (createNextApiHandler)
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn(() => async (req: any, res: any) => {
    // Echo back the request method
    res.status(200).json({ ok: true, method: req.method });
  }),
}));

// Mock the router (not used directly)
vi.mock('@calcom/trpc/server/routers/viewer/insights/_router', () => ({
  __esModule: true,
  insightsRouter: {},
}));

describe('App Router characterization for insights trpc route', () => {
  it('GET returns ok true with method GET', async () => {
    const mockReq = {
      method: 'GET',
      url: 'http://localhost/api/trpc/insights',
      headers: new Headers(),
    } as any;
    const res = await GET(mockReq);
    expect(res.status).toBe(200);
    const txt = await res.text();
    expect(JSON.parse(txt)).toEqual({ ok: true, method: 'GET' });
  });

  it('POST returns ok true with method POST', async () => {
    const mockReq = {
      method: 'POST',
      url: 'http://localhost/api/trpc/insights',
      headers: new Headers(),
      json: async () => ({ data: 'test' }),
    } as any;
    const res = await POST(mockReq);
    expect(res.status).toBe(200);
    const txt = await res.text();
    expect(JSON.parse(txt)).toEqual({ ok: true, method: 'POST' });
  });
});
