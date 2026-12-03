import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
export function middleware(req: NextRequest) {
 const path = req.nextUrl.pathname;
 if (path === '/admin/login') return NextResponse.next();
 if (!req.cookies.get('session_token')?.value) {
  const url = req.nextUrl.clone(); url.pathname = path.startsWith('/admin') ? '/admin/login' : '/login'; url.search = ''; url.searchParams.set('next', path); return NextResponse.redirect(url);
 }
 return NextResponse.next();
}
export const config = { matcher: ['/admin/:path*', '/dashboard/:path*'] };
