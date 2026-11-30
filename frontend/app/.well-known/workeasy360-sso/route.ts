/**
 * `/.well-known/workeasy360-sso`: the public sign-in compatibility document WorkEasy360's automatic setup reads
 * (platform ADR-074). The API serves it at /api/auth/workeasy360/compatibility-document; the edge sends only
 * /api/* to the API, so this route relays it - the API's body and status, never cached, passing on only
 * `challenge`. Nothing here signs or reads a key.
 */
export const dynamic = 'force-dynamic';

const CHALLENGE = /^[A-Za-z0-9_-]{1,256}$/;

/** The API's origin, from the build-time API URL (https://help.workeasy360.com/api/v1 -> https://help.workeasy360.com). */
function apiOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!configured) return '';
  try {
    return new URL(configured).origin;
  } catch {
    return '';
  }
}

export async function GET(request: Request): Promise<Response> {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const origin = apiOrigin();
  if (!origin) return new Response(JSON.stringify({ error: 'not_configured' }), { status: 503, headers });
  const challenge = new URL(request.url).searchParams.get('challenge');
  const target = new URL('/api/auth/workeasy360/compatibility-document', origin);
  if (challenge !== null) target.searchParams.set('challenge', CHALLENGE.test(challenge) ? challenge : 'invalid!');
  try {
    const upstream = await fetch(target, { cache: 'no-store', headers: { Accept: 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(10_000) });
    return new Response(await upstream.arrayBuffer(), { status: upstream.status, headers });
  } catch {
    return new Response(JSON.stringify({ error: 'unavailable' }), { status: 503, headers });
  }
}
