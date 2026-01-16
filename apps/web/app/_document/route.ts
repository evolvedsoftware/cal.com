import { renderToString } from 'react-dom/server';
import MyDocument from '../../pages/_document';
import { platform } from '@todesktop/client-core';
import { dir } from 'i18next';
import { IS_PRODUCTION } from '@calcom/lib/constants';
import { applyTheme, applyToDesktopClass } from '../../lib/pages/document/_applyThemeForDocument';
import getLocaleModule from '@calcom/features/auth/lib/getLocale';

/**
 * App Router route for the legacy custom Document.
 * Returns the fully rendered HTML document as a Response.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const asPath = url.pathname + url.search;

  // Resolve locale (fallback to 'en')
  let newLocale = 'en';
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const cookies: Record<string, string> = {};
    cookieHeader.split(';').forEach(pair => {
      const [k, v] = pair.trim().split('=');
      if (k) cookies[k] = decodeURIComponent(v ?? '');
    });
    // @ts-ignore – getLocale expects a request‑like object with cookies
    newLocale = await getLocaleModule.getLocale({ cookies } as any);
  } catch {
    newLocale = 'en';
  }

  // Embed handling (mirrors pages/_document logic)
  const parsedUrl = new URL(asPath, 'https://dummyurl');
  const isEmbedSnippetGeneratorPath = parsedUrl.pathname.startsWith('/event-types');
  const isEmbed =
    (parsedUrl.pathname.endsWith('/embed') || parsedUrl.searchParams.get('embedType') !== null) &&
    !isEmbedSnippetGeneratorPath;
  const embedColorScheme = parsedUrl.searchParams.get('ui.color-scheme');

  const newDir = dir(newLocale);

  const isDesktopApp = (() => {
    try {
      return platform.todesktop.isDesktopApp();
    } catch {
      return false;
    }
  })();

  // Render the document component
  const html = renderToString(
    <MyDocument
      isEmbed={isEmbed}
      embedColorScheme={embedColorScheme ?? undefined}
      newLocale={newLocale}
    />
  );

  // Return HTML response
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html',
    },
  });
}

// For completeness, expose other methods that delegate to GET
export const POST = GET;
export const PUT = GET;
export const DELETE = GET;
