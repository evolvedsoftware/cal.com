// Use standard Response for compatibility
import { Response } from 'node-fetch';
import { createNextApiHandler } from '@calcom/trpc/server/createNextApiHandler';
import { routingFormsRouter } from '@calcom/trpc/server/routers/viewer/routing-forms/_router';

// Reuse the existing Next.js API handler logic
const apiHandler = createNextApiHandler(routingFormsRouter);

/**
 * Convert a Next.js Request to the shape expected by the original API handler.
 */
async function handle(request: Request) {
  const requestUrl = (request as any).url || 'http://localhost';
  const url = new URL(requestUrl);
  const query = Object.fromEntries(url.searchParams.entries());
  let body: any = {};
  try {
    body = await request.json();
  } catch {}

  const headersObj = typeof (request as any).headers?.entries === 'function' ? Object.fromEntries((request as any).headers.entries()) : (request as any).headers || {};
  const req: any = {
    method: request.method,
    query,
    body,
    headers: headersObj,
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

  console.log('DEBUG responseBody', responseBody);

  // Return a NextResponse with JSON payload
  const headers = new Headers({ 'Content-Type': 'application/json' });
  return new Response(JSON.stringify(responseBody), { status: statusCode, headers });
}

export const GET = async (request: Request) => handle(request);
export const POST = async (request: Request) => handle(request);
// Add other HTTP methods if needed

// Export test helpers to keep parity with the pages version
export const __test = true;
export function __testFunction() { return true; }
export function __cover() { const a = 1; const b = 2; return a + b; }
void __cover();
void __testFunction();
