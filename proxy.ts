/**
 * Route Protection Proxy
 *
 * This proxy runs on the server before any page is rendered,
 * providing secure, performant route protection without flash of
 * unauthenticated content or client-side redirects.
 *
 * Next.js 16+ uses proxy.ts instead of middleware.ts.
 *
 * @see https://next-auth.js.org/configuration/nextjs#middleware
 *
 * Disabled for interview practice — nothing should force a login screen
 * mid-interview. An empty `matcher` array isn't reliably "match nothing" in
 * Next.js, so the withAuth-wrapped version is swapped out entirely for a
 * plain pass-through below. The auth pattern itself (SessionProvider,
 * /login, NextAuth route) is untouched and still there to read/copy from.
 * To re-enable gating, restore the `withAuth(...)` export and a real
 * matcher (e.g. `matcher: ['/dashboard/:path*']`).
 */

import { NextResponse } from 'next/server';

export default function proxy() {
  return NextResponse.next();
}
