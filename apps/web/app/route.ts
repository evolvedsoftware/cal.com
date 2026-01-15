import { NextResponse } from 'next/server';
import logger from '@calcom/lib/logger';
import { redactError } from '@calcom/lib/redactError';

/**
 * App Router handler for the error endpoint.
 * Mirrors the behavior of the legacy pages/_error.tsx getInitialProps.
 * It extracts optional query parameters to simulate error information.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const statusParam = url.searchParams.get('status');
  let statusCode: number;
  if (statusParam) {
    statusCode = Number(statusParam);
  } else {
    statusCode = 500;
  }
  const message = url.searchParams.get('message') ?? undefined;
  const errParam = url.searchParams.get('error');

  // Simulate error object if provided
  let err: unknown;
  if (errParam) {
    try {
      err = JSON.parse(errParam);
    } catch {
      err = new Error(errParam);
    }
    // Apply redaction similar to pages version
    const redacted = redactError(err as unknown);
    err = { ...redacted };
  }

  // Log server side handling
  logger.getSubLogger({ prefix: ['[error]'] }).debug(`App router error handling: ${statusCode}`);

  // Return JSON response mirroring the shape used by invokeHandler utility
  return NextResponse.json({ statusCode, err, message }, { status: statusCode });
}

export async function POST(request: Request): Promise<NextResponse> {
  // For POST, reuse GET logic (could be extended as needed)
  return GET(request);
}
