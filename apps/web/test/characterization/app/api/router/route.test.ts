import { describe, it, expect, beforeAll, vi } from 'vitest';
import { POST, OPTIONS } from '../../../../../app/api/router/route';

// Mock getRoutedUrl
vi.mock('@calcom/features/routing-forms/lib/getRoutedUrl', () => ({
  __esModule: true,
  getRoutedUrl: vi.fn(async () => ({ props: { message: 'ok' } })),
}));

describe('App Router router API', () => {
  let postHandler: any;
  let optionsHandler: any;

  beforeAll(() => {
    postHandler = POST;
    optionsHandler = OPTIONS;
  });

  it('OPTIONS returns 204', async () => {
    const req = new Request('http://localhost', { method: 'OPTIONS' });
    const res = await optionsHandler(req);
    expect(res.status).toBe(204);
  });

  it('POST success returns message', async () => {
    const req = new Request('http://localhost', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const res = await postHandler(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({ status: 'success', data: { message: 'ok' } });
  });

  it('POST notFound returns 404', async () => {
    const { getRoutedUrl } = await import('@calcom/features/routing-forms/lib/getRoutedUrl');
    (getRoutedUrl as any).mockImplementationOnce(async () => ({ notFound: true }));
    const req = new Request('http://localhost', { method: 'POST', body: JSON.stringify({}) });
    const res = await postHandler(req);
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json).toMatchObject({ status: 'error', data: { message: 'Form not found' } });
  });

  it('POST redirect returns redirect', async () => {
    const { getRoutedUrl } = await import('@calcom/features/routing-forms/lib/getRoutedUrl');
    (getRoutedUrl as any).mockImplementationOnce(async () => ({ redirect: { destination: 'http://example.com' } }));
    const req = new Request('http://localhost', { method: 'POST', body: JSON.stringify({}) });
    const res = await postHandler(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({ status: 'success', data: { redirect: 'http://example.com' } });
  });

  it('POST errorMessage returns 400', async () => {
    const { getRoutedUrl } = await import('@calcom/features/routing-forms/lib/getRoutedUrl');
    (getRoutedUrl as any).mockImplementationOnce(async () => ({ props: { errorMessage: 'Bad request' } }));
    const req = new Request('http://localhost', { method: 'POST', body: JSON.stringify({}) });
    const res = await postHandler(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toMatchObject({ status: 'error', data: { message: 'Bad request' } });
  });

  it('POST default error returns 500', async () => {
    const { getRoutedUrl } = await import('@calcom/features/routing-forms/lib/getRoutedUrl');
    (getRoutedUrl as any).mockImplementationOnce(async () => ({}));
    const req = new Request('http://localhost', { method: 'POST', body: JSON.stringify({}) });
    const res = await postHandler(req);
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json).toMatchObject({ status: 'error', data: { message: 'Neither Route nor custom message found.' } });
  });
});
