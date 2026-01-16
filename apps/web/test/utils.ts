type RequestOptions = {
  headers?: Record<string, any>;
  cookies?: Record<string, any>;
  type: 'app' | 'pages';
  method: string;
  query?: Record<string, any>;
  body?: any;
};

/**
 * Minimal invokeHandler utility for testing API handlers.
 * It creates mock NextApiRequest and NextApiResponse objects,
 * invokes the handler, and returns an object containing the status code
 * and any JSON/body sent.
 */
export async function invokeHandler(
  handler: (req: any, res: any) => any,
  opts: RequestOptions
) {
  const { method, query = {}, body = {} } = opts;

  const req: any = {
    method,
    query,
    ...(method !== 'GET' && method !== 'HEAD' ? { body } : {}),
    // Provide minimal properties used by handlers
    headers: opts.headers || {},
    cookies: opts.cookies || {},
    // Provide text() method for App Router handlers expecting raw body string
    text: async () => typeof body === 'string' ? body : JSON.stringify(body),
  };

  let statusCode: number | undefined;
  let responseBody: any;

  const res = {
      redirect(url: string) {
        statusCode = 302;
        responseBody = { redirect: url };
        return this;
      },
    status(code: number) {
      statusCode = code;
      return this;
    },
    setHeader(name: string, value: any) {
      // no-op for tracing headers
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
  };

  // Call the handler (may be async)
  const result = await handler(req, res);
  // If handler returns a NextResponse (App Router), extract JSON body
  let finalBody = responseBody;
  if (finalBody === undefined && result && typeof (result as any).json === 'function') {
    // result is a Response; attempt to read json
    try {
      finalBody = await (result as any).json();
    } catch {
      finalBody = result;
    }
  } else if (finalBody === undefined) {
    finalBody = result;
  }
  return { status: statusCode, body: finalBody };
}
