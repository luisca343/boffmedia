import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getValidSubdomain } from '@/lib/subdomain';
import { PATHNAME_HEADER } from '@/i18n/scopes';

// RegExp for public files
const PUBLIC_FILE = /\.[a-z0-9]+$/i;

function isPathPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export async function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const originalPath = url.pathname;

  // The operator drops the mod here for the API, never for distribution.
  let decoded: string;
  try {
    decoded = decodeURIComponent(originalPath);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (/^\/(?:smartrotom\/packs\/)?pixelmon[^/]*\.jar[. ]*\/?$/i.test(decoded)) {
    return new NextResponse(null, { status: 404 });
  }

  // Skip public files
  if (PUBLIC_FILE.test(originalPath) || isPathPrefix(originalPath, '/_next')) return;

  const host = req.headers.get('host');
  const subdomain = getValidSubdomain(host);

  if (subdomain && !isPathPrefix(originalPath, '/api') &&
      !isPathPrefix(originalPath, `/${subdomain}`)) {
    url.pathname = `/${subdomain}${originalPath === '/' ? '' : originalPath}`;
  }

  // The pathname is the ONLY input to route-scoped message loading (i18n/scopes.ts).
  // Overwrite rather than merge: a client-sent x-pathname must never pick the namespaces.
  // Publish the post-rewrite path so it matches the route that actually renders.
  const headers = new Headers(req.headers);
  headers.set(PATHNAME_HEADER, url.pathname);

  const options = { request: { headers } };
  return url.pathname === originalPath
    ? NextResponse.next(options)
    : NextResponse.rewrite(url, options);
}

// Configure which paths should be processed by the middleware
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
