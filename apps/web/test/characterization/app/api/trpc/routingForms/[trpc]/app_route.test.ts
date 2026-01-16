import { describe, it, expect, vi } from 'vitest';
import { GET, POST } from '../../../../../../../app/api/trpc/routingForms/[trpc]/route';

// Mock the underlying createNextApiHandler used by the route
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn(() => async (req: any, res: any) => {
    // Echo back the request method and router info
    res.status(200).json({ ok: true, method: req.method, router: req.router });
  }),
}));

// Mock the router (not needed directly but to verify it's passed)
vi.mock('@calcom/trpc/server/routers/viewer/routing-forms/_router', () => ({
  __esModule: true,
  routingFormsRouter: { mock: 'router' },
}));

describe('App Router characterization for routingForms trpc route', () => {
  it('GET returns ok true with method GET', async () => {
    const res = await GET(new Request('http://localhost/api/trpc/routingForms', { method: 'GET' }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, method: 'GET', router: undefined });
  });
});
