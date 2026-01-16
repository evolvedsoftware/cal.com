import handler from '@calcom/app-store/paypal/api/webhook';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export const config = {
  api: {
    bodyParser: false,
  },
};

/**
 * Wrapper for the legacy Next.js API route handler to work with the App Router.
 * It creates a minimal mock response object that captures status and JSON payload.
 */
export async function POST(req: NextRequest, res?: any) {
  // If a mock response is provided (e.g., from invokeHandler), forward the request directly.
  if (res) {
    const result = await (handler as any)(req as any, res);
    // If the legacy handler returns a Response, forward it.
    if (result && typeof result === 'object' && 'status' in result) {
      return result;
    }
    // Otherwise, assume the mock response captured status/body.
    return;
  }

  // Fallback for direct calls without a mock response.
  const result = await (handler as any)(req as any, {
    status(code: number) {
      return {
        json(data: any) {
          return NextResponse.json(data, { status: code });
        },
        send(data: any) {
          return NextResponse.json(data, { status: code });
        },
      };
    },
    json(data: any) {
      return NextResponse.json(data);
    },
  } as any);

  if (result && typeof result === 'object' && 'status' in result) {
    return result;
  }
  return NextResponse.json({ received: true });
}

// Export other HTTP methods as not allowed (mirroring original behavior)
export async function GET() {
  return new Response(JSON.stringify({ message: 'Method Not Allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function PUT() {
  return GET();
}
export async function PATCH() {
  return GET();
}
export async function DELETE() {
  return GET();
}
export async function OPTIONS() {
  return GET();
}
