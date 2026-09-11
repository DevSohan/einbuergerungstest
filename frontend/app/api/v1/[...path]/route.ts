import { auth } from '@clerk/nextjs/server';
import { NextRequest } from 'next/server';
export const dynamic = 'force-dynamic';
async function forward(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
    return Response.json({ message: 'Sign-in is temporarily unavailable.' }, { status: 503 });
  const { userId, getToken } = await auth();
  if (!userId) return Response.json({ message: 'Please sign in.' }, { status: 401 });
  const { path } = await params;
  const target = new URL(
    '/api/v1/' + path.map(encodeURIComponent).join('/'),
    process.env.BACKEND_URL ?? 'http://localhost:3001',
  );
  target.search = req.nextUrl.search;
  try {
    const response = await fetch(target, {
      method: req.method,
      headers: {
        authorization: 'Bearer ' + (await getToken()),
        'content-type': 'application/json',
      },
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : await req.text(),
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    return new Response(await response.text(), {
      status: response.status,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  } catch {
    return Response.json(
      { message: 'The service is temporarily unavailable. Please retry.' },
      { status: 503 },
    );
  }
}
export { forward as GET, forward as POST, forward as PATCH, forward as PUT, forward as DELETE };
