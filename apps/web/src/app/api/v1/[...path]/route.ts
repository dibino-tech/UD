import type { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const methods = ['GET', 'POST', 'PATCH', 'DELETE'] as const;
type Context = { params: Promise<{ path: string[] }> };
const requestHeaders = ['accept', 'authorization', 'content-type', 'cookie', 'x-csrf-token'] as const;
const responseHeaders = ['content-type', 'cache-control', 'set-cookie', 'retry-after'] as const;

async function proxy(request: NextRequest, context: Context): Promise<Response> {
  const upstreamBase = process.env.API_INTERNAL_URL;
  if (!upstreamBase) return Response.json({ statusCode: 503, code: 'API_UNAVAILABLE', message: 'API is not configured' }, { status: 503 });
  const { path } = await context.params;
  const upstream = new URL(`/api/v1/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`, upstreamBase);
  const headers = new Headers();
  for (const name of requestHeaders) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();
  let upstreamResponse: Response;
  try { upstreamResponse = await fetch(upstream, { method: request.method, headers, body, cache: 'no-store', redirect: 'manual' }); }
  catch { return Response.json({ statusCode: 503, code: 'API_UNAVAILABLE', message: 'API is unavailable' }, { status: 503 }); }
  const outgoing = new Headers();
  for (const name of responseHeaders) {
    if (name === 'set-cookie') {
      for (const cookie of upstreamResponse.headers.getSetCookie()) outgoing.append('set-cookie', cookie);
    } else {
      const value = upstreamResponse.headers.get(name);
      if (value !== null) outgoing.set(name, value);
    }
  }
  return new Response(upstreamResponse.body, { status: upstreamResponse.status, headers: outgoing });
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
export async function OPTIONS(): Promise<Response> { return new Response(null, { status: 204, headers: { Allow: methods.join(', ') } }); }
