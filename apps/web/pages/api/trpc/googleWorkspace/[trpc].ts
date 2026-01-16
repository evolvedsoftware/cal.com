import { createNextApiHandler } from "@calcom/trpc/server/createNextApiHandler";
import { googleWorkspaceRouter } from "@calcom/trpc/server/routers/viewer/googleWorkspace/_router";
import type { NextApiRequest, NextApiResponse } from "next";

// Wrapper to ensure the required `trpc` query param exists for the TRPC adapter.
export default async function handler(req: any, res?: any) {
  // Support both Pages API (req, res) and App Router (Request) signatures.
  // If only one argument is provided, treat it as an App Router Request.
  if (res === undefined) {
    // App Router case: `req` is a Request object.
    const request = req as Request;
    // Parse URL query parameters.
    const url = new URL(request.url);
    const queryObj: Record<string, string | string[]> = {};
    url.searchParams.forEach((value, key) => {
      if (queryObj[key]) {
        const existing = queryObj[key];
        queryObj[key] = Array.isArray(existing) ? [...existing, value] : [existing as string, value];
      } else {
        queryObj[key] = value;
      }
    });
    // Build a mock NextApiRequest compatible object.
    const mockReq: any = {
      method: request.method,
      query: queryObj,
      headers: Object.fromEntries(request.headers.entries()),
    };
    // Ensure trpc param exists.
    if (!mockReq.query.trpc) {
      mockReq.query.trpc = "";
    }
    // Minimal mock response compatible with NextApiResponse expectations.
    const mockRes: any = {
      statusCode: 200,
      headers: {} as Record<string, string>,
      setHeader(name: string, value: string) {
        this.headers[name] = value;
      },
      getHeader(name: string) {
        return this.headers[name];
      },
      getHeaders() {
        return this.headers;
      },
      writeHead(status: number, headers?: Record<string, string>) {
        this.statusCode = status;
        if (headers) this.headers = { ...this.headers, ...headers };
      },
      _getStatusCode() {
        return this.statusCode;
      },
      _getHeaders() {
        return this.headers;
      },
      _getData() {
        return this.body;
      },
      write(chunk: any) {
        this.body = (this.body || "") + chunk;
      },
      end(chunk?: any) {
        if (chunk) this.write(chunk);
      },
    };
    const nextHandler = createNextApiHandler(googleWorkspaceRouter);
    await nextHandler(mockReq, mockRes);
    // Build a fetch Response from the mock response.
    const responseInit: ResponseInit = {
      status: mockRes._getStatusCode(),
      headers: mockRes._getHeaders(),
    };
    const body = mockRes._getData();
    return new Response(body, responseInit);
  }

  // Pages API case.
  if (!req.query) {
    // For safety, initialise query object.
    (req as any).query = {};
  }
  if (!req.query.trpc) {
    (req.query as any).trpc = "";
  }
  const nextHandler = createNextApiHandler(googleWorkspaceRouter);
  return nextHandler(req, res);
}

