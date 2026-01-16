import { NextResponse } from 'next/server';
import { createNextApiHandler } from '@calcom/trpc/server/createNextApiHandler';
import { timezonesRouter } from '@calcom/trpc/server/routers/publicViewer/timezones/_router';

// Reuse the existing Next.js API handler logic, with public flag true
const apiHandler = createNextApiHandler(timezonesRouter, true);

/**
 * Convert a Next.js Request to the shape expected by the original API handler.
 */
async function handle(request: Request) {
  const url = new URL(request.url);
  const query = Object.fromEntries(url.searchParams.entries());
  let body: any = {};
  try {
    body = await request.json();
  } catch {}

  const req: any = {
    method: request.method,
    query,
    ...(request.method !== 'GET' && request.method !== 'HEAD' ? { body } : {}),
    headers: Object.fromEntries(request.headers.entries()),
    // Provide minimal properties used by handlers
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
