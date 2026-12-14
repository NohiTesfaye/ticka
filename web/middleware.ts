import { jwtVerify } from 'jose';
import { NextResponse, type NextRequest } from 'next/server';

// Role-based route protection. Verifies the same JWT the NestJS API issued.
const RULES: [string, string[]][] = [
  ['/dashboard/admin', ['ADMIN']],
  ['/dashboard/organizer', ['ORGANIZER']],
  ['/dashboard/attendee', ['ATTENDEE', 'ORGANIZER', 'ADMIN']],
];

export async function middleware(req: NextRequest) {
  const rule = RULES.find(([prefix]) => req.nextUrl.pathname.startsWith(prefix));
  if (!rule) return NextResponse.next();

  const toLogin = () => {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  };

  const token = req.cookies.get('access_token')?.value;
  if (!token) return toLogin();
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET));
    if (!rule[1].includes(payload.role as string)) {
      const url = req.nextUrl.clone();
      url.pathname = '/';
      url.search = '';
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  } catch {
    return toLogin();
  }
}

export const config = { matcher: ['/dashboard/:path*'] };
