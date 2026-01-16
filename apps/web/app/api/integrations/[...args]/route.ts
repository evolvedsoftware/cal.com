// Migration of pages/api/integrations/[...args].ts to App Router
// Implements the same logic using Next.js App Router (Request/Response)

import { NextRequest } from 'next/server';
import { getServerSession } from '@calcom/features/auth/lib/getServerSession';
import { deriveAppDictKeyFromType } from '@calcom/lib/deriveAppDictKeyFromType';
import { HttpError } from '@calcom/lib/http-error';
import prisma from '@calcom/prisma';
import { throwIfNotHaveAdminAccessToTeam } from '@calcom/app-store/_utils/throwIfNotHaveAdminAccessToTeam';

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
    redirect(url: string) {
      this.statusCode = 302;
      this.body = { redirect: url };
      return this;
    },
    send(data: any) {
      this.body = data;
      return this;
    },
  };
  return res;
}

// Core integration handling logic (extracted from the original pages handler)
async function handleIntegration(request: NextRequest, args: string[]) {
  // Attach session to request (mirrors pages version)
  // @ts-ignore – request is not a NextApiRequest but the handler only reads .session
  (request as any).session = await getServerSession({ req: request });

  // Validate args array
  if (!Array.isArray(args)) {
    return new Response(JSON.stringify({ message: 'API route not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const [appName, apiEndpoint] = args;
  const teamId = request.nextUrl.searchParams.get('teamId');

  try {
    const handlerMap = (await import('@calcom/app-store/apps.server.generated')).apiHandlers;
    const handlerKey = deriveAppDictKeyFromType(appName, handlerMap);
    const handlers = await handlerMap[handlerKey as keyof typeof handlerMap];
    if (!handlers) throw new HttpError({ statusCode: 404, message: `No handlers found for ${handlerKey}` });
    const handler = handlers[apiEndpoint as keyof typeof handlers] as any;
    if (typeof handler === 'undefined') throw new HttpError({ statusCode: 404, message: `API handler not found` });

    const resWrapper = createResWrapper();

    if (typeof handler === 'function') {
      await handler(request, resWrapper);
    } else {
      await defaultIntegrationAddHandler({
        slug: appName,
        supportsMultipleInstalls: handler.supportsMultipleInstalls,
        appType: handler.appType,
        user: (request as any).session?.user,
        teamId: Number(teamId),
        createCredential: handler.createCredential,
      });
      const redirectUrl = handler.redirect?.url ?? undefined;
      resWrapper.json({ url: redirectUrl, newTab: handler.redirect?.newTab });
    }

    // Default status if not set
    if (!resWrapper.writableEnded && !resWrapper.statusCode) {
      resWrapper.status(200);
    }
    const status = resWrapper.statusCode ?? 200;
    const payload = resWrapper.body !== undefined ? resWrapper.body : null;
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error(error);
    if (error instanceof HttpError) {
      return new Response(JSON.stringify({ message: error.message }), {
        status: error.statusCode,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (error instanceof Error) {
      return new Response(JSON.stringify({ message: error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ message: 'API handler not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

// Exported HTTP methods – both delegate to the same handler
export async function GET(request: NextRequest, { params }: { params: { args: string[] } }) {
  return handleIntegration(request, params.args);
}

export async function POST(request: NextRequest, { params }: { params: { args: string[] } }) {
  return handleIntegration(request, params.args);
}

// Helper for the default integration add flow (mirrors original function)
async function defaultIntegrationAddHandler({
  slug,
  supportsMultipleInstalls,
  appType,
  user,
  teamId = undefined,
  createCredential,
}: {
  slug: string;
  supportsMultipleInstalls: boolean;
  appType: string;
  user?: any;
  teamId?: number;
  createCredential: any;
}) {
  if (!user?.id) {
    throw new HttpError({ statusCode: 401, message: 'You must be logged in to do this' });
  }
  if (!supportsMultipleInstalls) {
    const alreadyInstalled = await prisma.credential.findFirst({
      where: {
        appId: slug,
        ...(teamId ? { AND: [{ userId: user.id }, { teamId }] } : { userId: user.id }),
      },
    });
    if (alreadyInstalled) {
      throw new Error('App is already installed');
    }
  }
  await throwIfNotHaveAdminAccessToTeam({ teamId: teamId ?? null, userId: user.id });
  await createCredential({ user, appType, slug, teamId });
}
