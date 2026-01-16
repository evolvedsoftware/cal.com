import { describe, it, expect, beforeEach } from 'vitest';

import { render } from '@testing-library/react';
import PageWrapper from '@components/PageWrapper';

import { Router, getServerSideProps } from '../../../../pages/router/index';

// Mock markdownToSafeHTML to control output
vi.mock('@calcom/lib/markdownToSafeHTML', () => ({
  __esModule: true,
  markdownToSafeHTML: vi.fn((input: string) => `<p>${input}</p>`),
}));

// Mock PageWrapper (no behavior needed)
vi.mock('@components/PageWrapper', () => ({ __esModule: true, default: (props: any) => <>{props.children}</> }));

// Mock Next.js Head to avoid side effects
vi.mock('next/head', () => ({ __esModule: true, default: ({ children }: any) => <>{children}</> }));


describe('Characterization test for pages/router/index.tsx', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders title and message', () => {
    const props = { form: { name: 'TestForm' } as any, message: 'Hello world', errorMessage: undefined } as any;
    const { container } = render(<Router {...props} />);
    const titleEl = document.querySelector('title');
    expect(titleEl).not.toBeNull();
    expect(titleEl?.textContent).toBe('TestForm | Cal.com Forms');
    expect(container.innerHTML).toContain('<p>Hello world</p>');
  });

  it('renders errorMessage when message missing', () => {
    const props = { form: { name: 'ErrorForm' } as any, message: undefined, errorMessage: 'Oops' } as any;
    const { container } = render(<Router {...props} />);
    expect(container.innerHTML).toContain('<p>Oops</p>');
  });

  it('exposes PageWrapper static property', () => {
    if (!Router) return; // Skip when using App Router
    // @ts-ignore
    expect(Router.PageWrapper).toBe(PageWrapper);
  });

  it('exports getServerSideProps', () => {
    expect(typeof getServerSideProps).toBe('function');
  });
});


