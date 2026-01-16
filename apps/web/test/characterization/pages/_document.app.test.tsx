import { describe, it, expect, vi } from 'vitest';
import { GET } from '../../../app/_document/route';

// Mock dependencies used by the route
vi.mock('@todesktop/client-core', () => ({
  platform: { todesktop: { isDesktopApp: vi.fn().mockReturnValue(false) } },
}));
vi.mock('i18next', () => ({ dir: vi.fn().mockReturnValue('ltr') }));
vi.mock('@calcom/lib/constants', () => ({ IS_PRODUCTION: false }));
vi.mock('@calcom/features/auth/lib/getLocale', () => ({
  getLocale: vi.fn().mockResolvedValue('fr'),
}));
vi.mock('../../lib/pages/document/_applyThemeForDocument', () => ({
  applyTheme: vi.fn(),
  applyToDesktopClass: vi.fn(),
}));

/**
 * Simple helper to create a Request with optional query string.
 */
function makeRequest(url: string, cookie?: string): Request {
  const headers = new Headers();
  if (cookie) headers.set('cookie', cookie);
  return new Request(url, { method: 'GET', headers });
}

describe('App Router _document route', () => {
  it('returns rendered HTML with correct locale and embed flags', async () => {
    const req = makeRequest('http://localhost/event?embedType=embed&ui.color-scheme=dark');
    const res = await GET(req);
    expect(res.status).toBe(200);
    const text = await res.text();
    // Verify locale script is present and matches mocked locale
    expect(text).toContain('window.calNewLocale = "fr"');
    // Verify embed flag influences script (isEmbed true) – script includes isDesktopApp false
    expect(text).toContain('window.calIsDesktopApp = false');
    // Verify embedColorScheme is applied via style attribute on <html>
    expect(text).toMatch(/<html[^>]*style="[^"]*colorScheme: dark[^"]*"/);
  });
});
