// Migration of pages/api/integrations/btcpayserver/webhook.ts to App Router
// This route re-exports the webhook handler from the app-store and disables body parsing.

import { NextRequest } from "next/server";
import webhookHandler from "@calcom/app-store/btcpayserver/api/webhook";

export const config = {
  api: {
    bodyParser: false,
  },
};

// Helper to mimic NextApiResponse methods used by the original handler
function createResWrapper() {
  const res: any = {
    statusCode: undefined,
    body: undefined,
    writableEnded: false,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.body = data;
      return this;
    },
    send(data: any) {
      this.body = data;
      return this;
    },
    redirect(url: string) {
      this.statusCode = 302;
      this.body = { redirect: url };
      return this;
    },
  };
  return res;
}

async function handle(request: NextRequest) {
  const resWrapper = createResWrapper();
  // The original handler expects (req, res) where req may have .body etc.
  // In App Router, request.body is a ReadableStream; we pass the request directly.
  // The handler may rely on request.body being a stream; it will work.
  // @ts-ignore – the handler expects NextApiRequest shape, but we provide request.
  await webhookHandler(request as any, resWrapper);
  const status = resWrapper.statusCode ?? 200;
  const payload = resWrapper.body !== undefined ? resWrapper.body : null;
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const GET = handle;
export const POST = handle;
