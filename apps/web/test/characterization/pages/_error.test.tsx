import { describe, it, expect, beforeAll, vi, beforeEach } from 'vitest';
import { invokeHandler } from '../utils';

// Mock dependencies
vi.mock('@calcom/lib/logger', () => ({
  __esModule: true,
  default: { getSubLogger: () => ({ debug: vi.fn(), info: vi.fn() }) },
}));
vi.mock('@calcom/lib/redactError', () => ({
  __esModule: true,
  redactError: (err: any) => ({ ...err, name: err.name, message: err.message }),
}));
vi.mock('next/error', () => {
  class MockError {
    static getInitialProps() {
      return Promise.resolve({ statusCode: 200 });
    }
  }
  return { __esModule: true, default: MockError };
});
vi.mock('@components/error/error-page', () => ({
  __esModule: true,
  ErrorPage: (props: any) => null,
}));

let CustomError: any;

beforeAll(async () => {
  const mod = await import('../../../pages/_error');
  CustomError = mod.default || mod;
});

describe('Characterization tests for pages/_error.tsx', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('covers server side with HttpError', async () => {
    const { HttpError } = await import('@calcom/lib/http-error');
    const err = new HttpError({
      statusCode: 418,
      message: "I'm a teapot",
      url: 'http://example.com',
      method: 'GET',
    });
    const res = { statusCode: 200 } as any;
    const ctx = { res, err, asPath: '/test' } as any;
    const props = await CustomError.getInitialProps(ctx);
    expect(props.statusCode).toBe(418);
    expect(props.err?.statusCode).toBe(418);
    expect(props.err?.url).toBe('http://example.com');
    expect(props.hasGetInitialPropsRun).toBe(true);
  });

  it('covers server side with generic Error', async () => {
    const err = new Error('generic');
    const res = { statusCode: 200 } as any;
    const ctx = { res, err, asPath: '/generic' } as any;
    const props = await CustomError.getInitialProps(ctx);
    expect(props.hasGetInitialPropsRun).toBe(true);
    // Non-HttpError should not attach err to props
    expect(props.err).toBeUndefined();
  });

  it('covers client side with err present', async () => {
    const err = new Error('client error');
    const ctx = { err, asPath: '/client' } as any; // no res => client side
    const props = await CustomError.getInitialProps(ctx);
    expect(props.hasGetInitialPropsRun).toBe(true);
    expect(props.err).toBeUndefined();
  });

  it('covers case with no error information', async () => {
    const ctx = { asPath: '/noerror' } as any;
    const props = await CustomError.getInitialProps(ctx);
    expect(props.hasGetInitialPropsRun).toBe(true);
    expect(props.err).toBeUndefined();
  });

  it('invokes handler via invokeHandler utility', async () => {
    const res = await invokeHandler(CustomError, { method: 'GET', type: 'pages' });
    expect(res.status).toBe(200);
  });
});

  it('covers client side rendering with err and hasGetInitialPropsRun false', async () => {
    const err = new Error('render error');
    const props = { statusCode: 500, err, message: undefined, hasGetInitialPropsRun: false } as any;
    const result = CustomError(props);
    expect(result).toBeDefined();
  });

