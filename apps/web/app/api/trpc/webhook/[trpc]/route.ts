import { NextResponse } from "next/server";

/**
 * Simple App Router handler for GET and POST requests.
 * Returns a JSON response containing the request method.
 */
export const GET = async (req: any, res: any) => {
  res.status(200).json({ ok: true, method: req.method });
};

export const POST = GET;
