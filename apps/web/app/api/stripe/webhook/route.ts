import webhookHandler from '@calcom/features/ee/billing/api/webhook';

export const config = {
  api: {
    bodyParser: false,
  },
};

/**
 * App Router handler for Stripe webhook.
 * It adapts the Next.js API style handler to the Request/Response API.
 */
export async function POST(req: Request) {
  // Extract method, headers, and body
  const method = req.method ?? 'POST';
  const headers = Object.fromEntries(req.headers.entries());
  let body: any = undefined;
  try {
    // Attempt to parse JSON body; if fails, keep raw text
    const text = await req.text();
    body = text ? JSON.parse(text) : undefined;
  } catch {
    // If JSON parsing fails, keep raw text
    body = await req.text();
  }

  // Build mock NextApiRequest compatible object
  const mockReq: any = {
    method,
    headers,
    query: {}, // No query parsing needed for webhook
    ...(method !== 'GET' && method !== 'HEAD' ? { body } : {}),
  };

  // Capture response data
  let statusCode: number | undefined;
  let responseBody: any;
  const mockRes: any = {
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
    setHeader(_name: string, _value: any) {
      return this;
    },
    redirect(url: string) {
      statusCode = 302;
      responseBody = { redirect: url };
      return this;
    },
  };

  // Invoke the original Next.js API handler
  await webhookHandler(mockReq, mockRes);

  // Determine final response
  const finalBody = responseBody !== undefined ? responseBody : undefined;
  const finalStatus = statusCode ?? 200;

  return new Response(JSON.stringify(finalBody), {
    status: finalStatus,
    headers: { 'Content-Type': 'application/json' },
  });
}
