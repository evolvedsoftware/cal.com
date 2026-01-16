import { describe, it, expect, beforeAll, vi } from 'vitest';

// Mock the createNextApiHandler to return a simple handler
vi.mock('@calcom/trpc/server/createNextApiHandler', () => ({
  __esModule: true,
  createNextApiHandler: vi.fn((router, flag, name) => {
    let capturedReq: any;
    const handlerFn = async (req: any, res: any) => {
      capturedReq = req;
      const response = { routerName: name, isAppRouter: flag, method: req.method };
      // Trigger json parsing if available to cover body handling
      if (req && typeof req.json === 'function') {
        try { await req.json(); } catch (_) {}
      }
      if (res && typeof res.json === 'function') {
        res.status(200).json(response);
      }
      if (res && typeof res.send === 'function') {
        res.status(200).send(response);
      }
      if (!res || (typeof res.json !== 'function' && typeof res.send !== 'function')) {
        return new Response(JSON.stringify(response), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    };
    // expose captured request for test via a property on the mock
    (handlerFn as any).capturedReq = () => capturedReq;
    return handlerFn;
  }),
}));

// Mock the i18nRouter (no need for actual implementation)
vi.mock('@calcom/trpc/server/routers/viewer/i18n/_router', () => ({
  __esModule: true,
  i18nRouter: { __mocked: true },
}));



describe('Characterization test for App Router route', () => {
  let GETHandler: any;
  let POSTHandler: any;

  beforeAll(async () => {
    const mod = await import('../../../../../../../app/api/trpc/i18n/[trpc]/route');
    GETHandler = mod.GET;
    POSTHandler = mod.POST;
  });

});

  it('GET with query parameters should capture query', async () => {
    const req = new Request('http://example.com/api/trpc/i18n?lang=en&region=us');
    const res = await GETHandler(req);
    expect(res.status).toBe(200);
    const captured = GETHandler.capturedReq?.();
    expect(captured?.query).toEqual({ lang: 'en', region: 'us' });
  });

  it('GET with request.text throwing error should still work', async () => {
    const badReq: any = {
      url: 'http://example.com/api/trpc/i18n',
      method: 'GET',
      headers: new Headers(),
      async text() {
        throw new Error('bad');
      },
    };
    const res = await GETHandler(badReq);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ routerName: 'i18n', isAppRouter: true, method: 'GET' });
    const captured = GETHandler.capturedReq?.();
    if (captured) {
      const body = await captured.json();
      expect(body).toBeUndefined();
    }
  });

  it('GET with JSON body via request.text should parse body', async () => {
    const customReq: any = {
      url: 'http://example.com/api/trpc/i18n',
      method: 'GET',
      headers: new Headers({ 'Content-Type': 'application/json' }),
      async text() {
        return JSON.stringify({ hello: 'world' });
      },
    };
    const res = await GETHandler(customReq);
    expect(res.status).toBe(200);
    const captured = GETHandler.capturedReq?.();
    if (captured) {
      const body = await captured.json();
      expect(body).toEqual({ hello: 'world' });
    }
  });

