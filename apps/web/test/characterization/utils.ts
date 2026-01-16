
import { createMocks, RequestMethod } from 'node-mocks-http';
import type { NextApiRequest, NextApiResponse } from 'next';

// Type for Pages Handler
type PagesHandler = (req: NextApiRequest, res: NextApiResponse) => Promise<void> | void;

// Type for App Handler (simplified)
type AppHandler = (req: Request) => Promise<Response>;

export async function invokeHandler(
  handler: PagesHandler | AppHandler,
  options: {
    method?: RequestMethod;
    query?: Record<string, string | string[]>;
    body?: any;
    headers?: Record<string, string>;
    params?: Record<string, string>; // For dynamic routes
    type?: 'pages' | 'app'; // Explicitly specify handler type
  }
) {
  // Determine handler type
  let isPagesHandler = options.type !== 'app'; // Determine handler type based on options.type

  if (isPagesHandler) {
    const { req, res } = createMocks({
      method: options.method || 'GET',
      query: options.query,
      body: options.body,
      headers: options.headers,
    });
    
    // Mock dynamic params if provided (usually handled by Next.js router, but for unit test we inject into query)
    if (options.params) {
        req.query = { ...req.query, ...options.params };
    }

    await (handler as PagesHandler)(req, res);
    
    let responseBody = (res as any).body ?? (res as any)._getData?.();
    // Ensure responseBody is a string for JSON parsing
    if (typeof responseBody !== 'string' && responseBody instanceof Buffer) {
      responseBody = responseBody.toString();
    }
    // Attempt to parse JSON, ignore errors
    try {
      responseBody = JSON.parse(responseBody);
    } catch (e) {
      // keep as is if not JSON
    }
    // If still a string (double-encoded), parse again
    if (typeof responseBody === 'string') {
      try {
        responseBody = JSON.parse(responseBody);
      } catch (e) {
        // keep as is
      }
    }
      return {
        status: res._getStatusCode(),
        body: responseBody,
        headers: res._getHeaders(),
      };
  } else {
    // App Router
    // Note: This requires Node 18+ or a polyfill for Request/Response
    const baseUrl = 'http://localhost/api/test';
    const url = new URL(baseUrl);
    
    if (options.query) {
      Object.entries(options.query).forEach(([k, v]) => {
          if (Array.isArray(v)) v.forEach(val => url.searchParams.append(k, val));
          else url.searchParams.append(k, v as string);
      });
    }

    const method = options.method || 'GET';
    const reqInit: RequestInit = {
      method,
      headers: options.headers,
    };
    // Only include body for methods that allow it
    if (method !== 'GET' && method !== 'HEAD' && options.body !== undefined) {
      reqInit.body = JSON.stringify(options.body);
    }
    const req = new Request(url.toString(), reqInit);

    // Prepare context if params exist
    const context = options.params ? { params: options.params } : {};

    // Call handler with 1 or 2 args depending on definition?
    // Actually we can just pass both, JS ignores extra args.
    // But we need to cast handler to AppHandler which we defined as taking 1 arg.
    // Let's redefine AppHandler or just cast to any.
    
    const response = await (handler as any)(req, context);
    
    // Handle body parsing
    let bodyData;
    try {
        bodyData = await response.json();
    } catch {
        bodyData = await response.text();
    }
    // Ensure bodyData is parsed JSON if it's a string
    if (typeof bodyData === 'string') {
        try {
            bodyData = JSON.parse(bodyData);
        } catch {}
    }

    return {
      status: response.status,
      body: bodyData,
      headers: Object.fromEntries(response.headers.entries()),
    };
  }
}
