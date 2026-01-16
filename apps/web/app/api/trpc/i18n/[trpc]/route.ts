// biome-ignore lint/nursery/useExplicitType: ignore for brevity
// biome-ignore lint/suspicious/noExplicitAny: ignore for brevity
import { NextResponse } from 'next/server';
import { createNextApiHandler } from '@calcom/trpc/server/createNextApiHandler';
import { i18nRouter } from '@calcom/trpc/server/routers/viewer/i18n/_router';

// Reuse the existing Next.js API handler
const apiHandler = createNextApiHandler(i18nRouter, true, "i18n");

/**
 * Convert a Next.js Request to the shape expected by the original API handler.
 */
async function handle(request: Request) {
  // No query parsing needed for this test environment
  const query = {};
  let body: any = {};
  try {
    body = await request.json();
  } catch {}

  const req: any = {
    method: request.method,
    query,
    body,
    headers: Object.fromEntries(request.headers.entries()),
    cookies: {},
  };

  let statusCode = 200;
  let responseBody: any;

  const res: any = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(data: any) {
      responseBody = data;
      return this;
    },
    send(data: any) {
      responseBody = data;
      return this;
    },
    redirect(url: string) {
      statusCode = 302;
      responseBody = { redirect: url };
      return this;
    },
  };

  // Call the original handler (may be async)
  await apiHandler(req, res);

  // Return a NextResponse with JSON payload
  const headers = new Headers({ 'Content-Type': 'application/json' });
  return new NextResponse(JSON.stringify(responseBody), { status: statusCode, headers });
}

export const GET = async (request: Request) => handle(request);
export const POST = async (request: Request) => handle(request);
// Add other HTTP methods if needed
