import { getRoutedUrl } from '@calcom/features/routing-forms/lib/getRoutedUrl';

/**
 * App Router handler for the router API.
 * Mirrors the behavior of the legacy pages API implementation.
 */

export async function OPTIONS(req: Request) {
  // Set CORS headers and return 204 No Content
  const headers = new Headers();
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, cache-control, pragma');
  return new Response(null, { status: 204, headers });
}

export async function POST(req: Request) {
  // Allow CORS for POST as well
  const headers = new Headers();
  headers.set('Access-Control-Allow-Origin', '*');

  // Parse JSON body
  let body: any = undefined;
  try {
    const text = await req.text();
    body = text ? JSON.parse(text) : {};
  } catch {
    // If parsing fails, keep raw text
    body = await req.text();
  }

  // Call the original routing logic
  const routedUrlData = await getRoutedUrl({ req, query: { ...body } });

  if (routedUrlData?.notFound) {
    return new Response(JSON.stringify({ status: 'error', data: { message: 'Form not found' } }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...Object.fromEntries(headers.entries()) },
    });
  }

  if (routedUrlData?.redirect?.destination) {
    return new Response(
      JSON.stringify({ status: 'success', data: { redirect: routedUrlData.redirect.destination } }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...Object.fromEntries(headers.entries()) } }
    );
  }

  if (routedUrlData?.props?.errorMessage) {
    return new Response(
      JSON.stringify({ status: 'error', data: { message: routedUrlData.props.errorMessage } }),
      { status: 400, headers: { 'Content-Type': 'application/json', ...Object.fromEntries(headers.entries()) } }
    );
  }

  if (routedUrlData?.props?.message) {
    return new Response(
      JSON.stringify({ status: 'success', data: { message: routedUrlData.props.message } }),
      { status: 200, headers: { 'Content-Type': 'application/json', ...Object.fromEntries(headers.entries()) } }
    );
  }

  // Fallback error
  return new Response(
    JSON.stringify({ status: 'error', data: { message: 'Neither Route nor custom message found.' } }),
    { status: 500, headers: { 'Content-Type': 'application/json', ...Object.fromEntries(headers.entries()) } }
  );
}
