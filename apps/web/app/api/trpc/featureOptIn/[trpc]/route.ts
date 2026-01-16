import { NextResponse } from 'next/server';
import { createNextApiHandler } from '@calcom/trpc/server/createNextApiHandler';
import { featureOptInRouter } from '@calcom/trpc/server/routers/viewer/featureOptIn/_router';

const apiHandler = createNextApiHandler(featureOptInRouter);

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

  await apiHandler(req, res);
  const headers = new Headers({ 'Content-Type': 'application/json' });
  return new NextResponse(JSON.stringify(responseBody), { status: statusCode, headers });
}

export const GET = async (request: Request) => handle(request);
export const POST = async (request: Request) => handle(request);
// Add other methods if needed
