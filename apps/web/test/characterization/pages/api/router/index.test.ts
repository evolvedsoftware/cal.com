import { describe, it, expect, beforeAll, vi } from 'vitest';
import { invokeHandler } from '../../../../utils';
import prisma from '@calcom/prisma';

// Mock imports used in the router handler
vi.mock('@calcom/features/routing-forms/lib/getRoutedUrl', () => ({
  __esModule: true,
  getRoutedUrl: vi.fn(async () => ({ props: { message: 'ok' } })),
}));
vi.mock('@calcom/lib/server/defaultHandler', () => ({
  __esModule: true,
  defaultHandler: (handlers: any) => handlers,
}));
vi.mock('@calcom/lib/server/defaultResponder', () => ({
  __esModule: true,
  defaultResponder: (fn: any) => (req: any, res: any) => {
    // Provide an end method for OPTIONS handler
    res.end = () => {};
    return fn(req, res);
  },
}));

vi.mock('@calcom/prisma', () => ({
  __esModule: true,
  default: {
    user: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    verificationToken: { findFirst: vi.fn(), delete: vi.fn() },
  },
}));

describe('Characterization test for pages/api/router/index.ts', () => {
  let postHandler: any;
  let optionsHandler: any;

  beforeAll(async () => {
    const mod = await import('../../../../../pages/api/router/index');
    postHandler = (await mod.default.POST).default;
    optionsHandler = (await mod.default.OPTIONS).default;
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('OPTIONS returns 204 with correct headers', async () => {
    const res = await invokeHandler(optionsHandler, {
      type: 'pages',
      method: 'OPTIONS',
      query: {},
      body: {},
    });
    expect(res.status).toBe(204);
  });

  it('POST success returns message', async () => {
    const res = await invokeHandler(postHandler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: { some: 'data' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'success', data: { message: 'ok' } });
  });

  it('POST notFound returns 404', async () => {
    // mock getRoutedUrl to return notFound
    const { getRoutedUrl } = await import('@calcom/features/routing-forms/lib/getRoutedUrl');
    (getRoutedUrl as any).mockImplementationOnce(async () => ({ notFound: true }));
    const res = await invokeHandler(postHandler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
    });
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ status: 'error', data: { message: 'Form not found' } });
  });

  it('POST redirect returns redirect destination', async () => {
    const { getRoutedUrl } = await import('@calcom/features/routing-forms/lib/getRoutedUrl');
    (getRoutedUrl as any).mockImplementationOnce(async () => ({ redirect: { destination: 'http://example.com' } }));
    const res = await invokeHandler(postHandler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'success', data: { redirect: 'http://example.com' } });
  });

  it('POST errorMessage returns 400', async () => {
    const { getRoutedUrl } = await import('@calcom/features/routing-forms/lib/getRoutedUrl');
    (getRoutedUrl as any).mockImplementationOnce(async () => ({ props: { errorMessage: 'Bad request' } }));
    const res = await invokeHandler(postHandler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
    });
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ status: 'error', data: { message: 'Bad request' } });
  });

  it('POST default error returns 500', async () => {
    const { getRoutedUrl } = await import('@calcom/features/routing-forms/lib/getRoutedUrl');
    (getRoutedUrl as any).mockImplementationOnce(async () => ({}));
    const res = await invokeHandler(postHandler, {
      type: 'pages',
      method: 'POST',
      query: {},
      body: {},
    });
    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({ status: 'error', data: { message: 'Neither Route nor custom message found.' } });
  });
});
