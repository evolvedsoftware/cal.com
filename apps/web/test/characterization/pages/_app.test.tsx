import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';

// Mock dependencies
vi.mock('next-auth/react', () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@calcom/features/notifications/WebPushContext', () => ({
  WebPushProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('react-inlinesvg/provider', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@calcom/trpc/react', () => ({
  trpc: { withTRPC: (Comp: any) => Comp },
}));

// Mock getLocale used in getInitialProps
vi.mock('@calcom/features/auth/lib/getLocale', () => ({
  getLocale: vi.fn().mockResolvedValue('fr'),
}));

// Helper component to simulate a page component
const DummyComponent = (props: any) => <div data-testid="dummy">Dummy Component</div>;

// Optional PageWrapper for testing conditional rendering
const PageWrapper = (props: any) => <div data-testid="wrapper">Page Wrapper</div>;

describe('Characterization test for pages/_app.tsx', () => {
  let MyApp: any;

  beforeAll(async () => {
    // Dynamically import the module to get the wrapped component (default export)
    const mod = await import('../../../pages/_app');
    MyApp = mod.default;
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders component without PageWrapper', () => {
    render(
      <MyApp Component={DummyComponent} pageProps={{}} />
    );
    const el = screen.getByTestId('dummy');
    expect(el).toBeTruthy();
  });

  it('renders component with PageWrapper when provided', () => {
    // Attach PageWrapper to the dummy component
    (DummyComponent as any).PageWrapper = PageWrapper;
    render(
      <MyApp Component={DummyComponent} pageProps={{}} />
    );
    const wrapperEl = screen.getByTestId('wrapper');
    expect(wrapperEl).toBeTruthy();
    // Cleanup for other tests
    delete (DummyComponent as any).PageWrapper;


  });

  it('getInitialProps returns locale from window when no request', async () => {
    // Simulate window.calNewLocale
    (global as any).window = { calNewLocale: 'es' };
    const mod = await import('../../../pages/_app');
    const getInitialProps = (mod as any).default.getInitialProps || (mod as any).MyApp?.getInitialProps;
    expect(getInitialProps).toBeDefined();
    const ctx = { ctx: {} } as any;
    const result = await getInitialProps(ctx);
    expect(result).toEqual({ pageProps: { newLocale: 'es' } });
    // Clean up
    delete (global as any).window;
  });

  it('getInitialProps returns locale from request', async () => {
    const mod = await import('../../../pages/_app');
    // Access static method (should be hoisted by withTRPC)
    const getInitialProps = (mod as any).default.getInitialProps || (mod as any).MyApp?.getInitialProps;
    expect(getInitialProps).toBeDefined();
    const ctx = { ctx: { req: { headers: {}, url: '/', method: 'GET' } } } as any;
    const result = await getInitialProps(ctx);
    expect(result).toEqual({ pageProps: { newLocale: 'fr' } });
  });
});
