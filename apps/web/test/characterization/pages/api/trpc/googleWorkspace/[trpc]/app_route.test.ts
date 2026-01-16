import { describe, it, expect, beforeAll, vi } from 'vitest';
import { GET, POST } from '../../../../../../../../../../apps/web/app/api/trpc/googleWorkspace/[trpc]/route';

// Mock the underlying createNextApiHandler used by the route
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn(() => async (req: any, res: any) => {
    // Echo back the request method
    res.status(200).json({ ok: true, method: req.method });
  }),
}));

// Mock the router (not needed directly)
vi.mock('@calcom/trpc/server/routers/viewer/googleWorkspace/_router', () => ({
  __esModule: true,
  googleWorkspaceRouter: {},
}));

describe('App Router characterization for googleWorkspace trpc route', () => {
  it('GET returns ok true with method GET', async () => {
    const res = await GET(new Request('http://localhost/api/trpc/googleWorkspace', { method: 'GET' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, method: 'GET' });
  });

  it('POST returns ok true with method POST', async () => {
    const req = new Request('http://localhost/api/trpc/googleWorkspace', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: 'test' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, method: 'POST' });
  });
});
