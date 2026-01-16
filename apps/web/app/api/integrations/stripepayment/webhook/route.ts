import webhookHandler from "@calcom/features/ee/payments/api/webhook";
import { NextResponse } from "next/server";

export const config = {
  api: {
    bodyParser: false,
  },
};

// GET handler – not used by Stripe but required by Next.js App Router
export async function GET(request: Request) {
  return new NextResponse(null, { status: 200 });
}

// POST handler forwards the request to the original webhook implementation
export async function POST(request: Request) {
  // Build a minimal NextApi-like request object
  const req: any = {
    method: "POST",
    headers: Object.fromEntries(request.headers.entries()),
    // Parse JSON body if possible
    body: await request.json().catch(() => ({})),
    query: {},
  };

  let statusCode: number | undefined;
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

  // Call the original handler (expects (req, res))
  await webhookHandler(req, res);

  const body = responseBody !== undefined ? JSON.stringify(responseBody) : null;
  return new Response(body, {
    status: statusCode ?? 200,
    headers: {
      "Content-Type": "application/json",
    },
  });
}
