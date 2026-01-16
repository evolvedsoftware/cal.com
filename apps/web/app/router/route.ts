import { isbot } from "isbot";
import { NextResponse } from "next/server";
import { getRoutedUrl, hasEmbedPath } from "@calcom/features/routing-forms/lib/getRoutedUrl";
import logger from "@calcom/lib/logger";
import { TRPCError } from "@trpc/server";

const log = logger.getSubLogger({ prefix: ["router/route"] });

// Positive message for bots
const BOT_MESSAGE = "Thank you for your interest! We will be in touch soon.";

/**
 * GET handler for the router endpoint in the App Router.
 * Mirrors the legacy getServerSideProps logic.
 */
export async function GET(request: Request) {
  try {
    const userAgent = request.headers.get("user-agent");
    if (userAgent && isbot(userAgent)) {
      log.info(`[BOT] Ignoring request from user agent: ${userAgent}`);
      const url = new URL(request.url);
      const isEmbed = hasEmbedPath(url.pathname + url.search);
      return NextResponse.json({
        isEmbed,
        form: null,
        message: BOT_MESSAGE,
        errorMessage: null,
      });
    }

    // Construct minimal context for getRoutedUrl
    const url = new URL(request.url);
    const context = {
      req: {
        headers: Object.fromEntries(request.headers.entries()),
        url: url.pathname + url.search,
      },
      res: {
        // placeholder for statusCode mutation
        statusCode: 200,
      },
    } as any;

    const result = await getRoutedUrl(context);
    // getRoutedUrl returns { props: ... }
    return NextResponse.json(result.props);
  } catch (error) {
    if (error instanceof TRPCError && error.code === "TOO_MANY_REQUESTS") {
      const url = new URL(request.url);
      const isEmbed = hasEmbedPath(url.pathname + url.search);
      return new Response(
        JSON.stringify({
          isEmbed,
          form: null,
          message: null,
          errorMessage: error.message,
        }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }
    throw error;
  }
}

// Export POST as same as GET for now
export const POST = GET;
