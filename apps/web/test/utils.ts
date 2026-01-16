type RequestOptions = {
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
    body,
    // Provide minimal properties used by handlers
    headers: {},
    cookies: opts.cookies || {},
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
  await handler(req, res);

  return { status: statusCode, body: responseBody };
}
