import { insightsRouter } from '@calcom/trpc/server/routers/viewer/insights/_router';
import { createNextApiHandler } from '@calcom/trpc/server/createNextApiHandler';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

// Create the original Next.js API handler (expects Node.js req/res)
const handler = createNextApiHandler(insightsRouter);

/** Convert a NextRequest to a minimal Node-like request object */
function toNodeRequest(request: NextRequest) {
  const url = new URL(request.url);
  const query: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    query[key] = value;
  });
  return {
    method: request.method,
    query,
    // body will be attached later for POST
    body: undefined,
    headers: Object.fromEntries(request.headers.entries()),
  } as any;
}

/** Minimal response shim that captures status and JSON payload */
function createNodeResponse() {
  let statusCode = 200;
  let payload: any = undefined;
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: any) {
      payload = data;
      return res;
    },
    send(data: any) {
      payload = data;
      return res;
    },
    redirect(url: string) {
      statusCode = 302;
      payload = { redirect: url };
      return res;
    },
  } as any;
  const getResponse = () =>
    new NextResponse(JSON.stringify(payload), {
      status: statusCode,
      headers: { 'Content-Type': 'application/json' },
    });
  return { res, getResponse };
}

export async function GET(request: NextRequest) {
  const nodeReq = toNodeRequest(request);
  const { res, getResponse } = createNodeResponse();
  await handler(nodeReq, res);
  return getResponse();
}

export async function POST(request: NextRequest) {
  const nodeReq = toNodeRequest(request);
  try {
    nodeReq.body = await request.json();
  } catch {
    // If body is not JSON, leave undefined
  }
  const { res, getResponse } = createNodeResponse();
  await handler(nodeReq, res);
  return getResponse();
}
