const ALLOWED_ORIGINS = new Set([
  'https://ohazem22-22.github.io',
  'https://callcenter-seat-plan.pages.dev',
  'https://bm-daily-seat-plan.netlify.app',
]);

function getCorsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {};
  const isAllowed =
    ALLOWED_ORIGINS.has(origin) ||
    origin.startsWith('http://localhost:') ||
    origin.startsWith('http://127.0.0.1:');

  if (!isAllowed) return {};

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-password',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export const onRequest: PagesFunction = async (context) => {
  const origin = context.request.headers.get('Origin');
  const corsHeaders = getCorsHeaders(origin);

  if (context.request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  const response = await context.next();
  if (Object.keys(corsHeaders).length === 0) {
    return response;
  }

  const nextResponse = new Response(response.body, response);
  for (const [key, value] of Object.entries(corsHeaders)) {
    nextResponse.headers.set(key, value);
  }
  return nextResponse;
};
