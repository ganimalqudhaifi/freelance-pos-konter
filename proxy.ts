import { NextResponse, type NextRequest } from 'next/server';

// Fast path: send signed-out deep links to /login?next=<path> so login returns there.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === '/' || pathname.startsWith('/login')) return NextResponse.next();
  if (request.cookies.has('pos_session')) return NextResponse.next();
  const url = new URL('/login', request.url);
  url.searchParams.set('next', pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\..*).*)'],
};
