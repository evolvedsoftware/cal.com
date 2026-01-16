import NextAuth from "next-auth";
import { getOptions } from "@calcom/features/auth/lib/next-auth-options";
import { getTrackingFromCookies } from "@calcom/lib/tracking";

/**
 * Parse cookies from the Request object into a plain object.
 */
function parseCookies(request: Request): Record<string, string> {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const cookies: Record<string, string> = {};
  for (const pair of cookieHeader.split(";").map((c) => c.trim()).filter(Boolean)) {
    const [key, ...rest] = pair.split("=");
    cookies[key] = rest.join("=");
  }
  return cookies;
}

// Export handlers for the App Router
export const GET = async (request: Request) => {
  const cookies = parseCookies(request);
  return NextAuth(request, getOptions({
    getDubId: () => cookies.dub_id || cookies.dclid,
    getTrackingData: () => getTrackingFromCookies(cookies),
  }));
};

export const POST = GET;
