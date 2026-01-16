import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';

// Mock next/document to avoid Next.js internals
import React from 'react';
vi.mock('next/document', () => ({
  __esModule: true,
  default: class Document extends React.Component {
    static async getInitialProps() { return {}; }
    render() { return null; }
  },
  Html: (props: any) => <html {...props}>{props.children}</html>,
  Head: (props: any) => <head>{props.children}</head>,
  Main: () => <div>main</div>,
  NextScript: () => <script />,
}));

// Mock dependencies
vi.mock('@todesktop/client-core', () => ({
  platform: { todesktop: { isDesktopApp: vi.fn() } },
}));
vi.mock('i18next', () => ({ dir: vi.fn() }));
vi.mock('../../../lib/pages/document/_applyThemeForDocument', () => ({
  applyTheme: vi.fn(),
  applyToDesktopClass: vi.fn(),
}));
vi.mock('@calcom/lib/constants', () => ({ IS_PRODUCTION: false }));
vi.mock('@calcom/features/auth/lib/getLocale', () => ({
  getLocale: vi.fn().mockResolvedValue('fr'),
}));

describe('Characterization test for pages/_document.tsx', () => {
  it('getInitialProps returns correct values for embed URL', async () => {
    const ctx = {
      req: {} as any,
      asPath: '/event?embedType=embed&ui.color-scheme=dark',
    } as any;
    // Mock platform response
    const { platform } = await import('@todesktop/client-core');
    platform.todesktop.isDesktopApp.mockReturnValue(true);
    // Mock i18next dir
    const { dir } = await import('i18next');
    dir.mockReturnValue('ltr');

    const { default: MyDocument } = await import('../../../pages/_document');
    const result = await (MyDocument as any).getInitialProps(ctx);
    expect(result.newLocale).toBe('fr');
    expect(result.isEmbed).toBe(true);
    expect(result.embedColorScheme).toBe('dark');
  });

  it('renders document with correct attributes', async () => {
    const props = {
      isEmbed: false,
      embedColorScheme: undefined,
      newLocale: 'en',
    } as any;
    const { platform } = await import('@todesktop/client-core');
    platform.todesktop.isDesktopApp.mockReturnValue(false);
    const { dir } = await import('i18next');
    dir.mockReturnValue('ltr');

    const { default: MyDocument } = await import('../../../pages/_document');
    const { container } = render(<MyDocument {...props} />);
    // Check html lang attribute
    const html = container.querySelector('html');
    expect(html?.getAttribute('lang')).toBe('en');
    // Ensure script contains window.calIsDesktopApp false
    const script = container.querySelector('script#newLocale');
    expect(script?.textContent).toContain('window.calIsDesktopApp = false');
  });

  it('handles desktop app detection error gracefully', async () => {
    const props = {
      isEmbed: false,
      embedColorScheme: undefined,
      newLocale: 'en',
    } as any;
    const { platform } = await import('@todesktop/client-core');
    platform.todesktop.isDesktopApp.mockImplementation(() => { throw new Error('test'); });
    const { dir } = await import('i18next');
    dir.mockReturnValue('ltr');

    const { default: MyDocument } = await import('../../../pages/_document');
    const { container } = render(<MyDocument {...props} />);
    const script = container.querySelector('script#newLocale');
    expect(script?.textContent).toContain('window.calIsDesktopApp = false');
  });
});
