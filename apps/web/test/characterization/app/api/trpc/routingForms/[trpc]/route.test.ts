import { describe, it, expect, vi } from 'vitest';
import { GET, POST } from '../../../../../../../app/api/trpc/routingForms/[trpc]/route';

// Mock the underlying createNextApiHandler used by the route
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn(() => async (req: any, res: any) => {
    // Respond differently based on request method
    if (req.method === 'GET') {
      res.status(200).json({ ok: true, method: req.method, router: req.router });
    } else if (req.method === 'POST') {
      // Echo back the posted body using send
      res.status(201).send({ ok: true, received: req.body, router: req.router });
    } else if (req.method === 'PUT') {
      // Simulate a redirect response
      res.redirect('http://example.com');
    } else if (req.method === 'DELETE') {
      // Simulate unsupported method fallback
      res.status(400).json({ error: 'Unsupported method' });
    }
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

  it('POST returns ok true with posted body', async () => {
    const request = new Request('http://localhost/api/trpc/routingForms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: 'test' }),
    });
    const res = await POST(request);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toEqual({ ok: true, received: { data: 'test' }, router: undefined });
  });

  it('PUT returns redirect', async () => {
    const request = new Request('http://localhost/api/trpc/routingForms', { method: 'PUT' });
    const res = await GET(request); // using GET function but method is PUT, handler will see method
    expect(res.status).toBe(302);
    const body = await res.json();
    expect(body).toEqual({ redirect: 'http://example.com' });
  });

  it('DELETE returns unsupported method error', async () => {
    const request = new Request('http://localhost/api/trpc/routingForms', { method: 'DELETE' });
    const res = await GET(request);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toEqual({ error: 'Unsupported method' });
  });
});
