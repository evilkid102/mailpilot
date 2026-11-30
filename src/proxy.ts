import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED_PREFIXES = ['/w/', '/onboarding', '/admin', '/account']
const AUTH_PAGES = ['/login', '/signup']

/**
 * Refreshes the Supabase session cookie on every request and performs an *optimistic* redirect
 * for signed-out users. This is a UX convenience only. Real authorization happens in the data
 * access layer (src/lib/auth/dal.ts) and in Postgres RLS.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return response

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options)
        }
        for (const [header, value] of Object.entries(headers)) response.headers.set(header, value)
      },
    },
  })

  const { data } = await supabase.auth.getClaims()
  const isSignedIn = Boolean(data?.claims?.sub)
  const { pathname, search } = request.nextUrl

  if (!isSignedIn && PROTECTED_PREFIXES.some((p) => pathname.startsWith(p))) {
    const login = request.nextUrl.clone()
    login.pathname = '/login'
    login.search = `?next=${encodeURIComponent(pathname + search)}`
    return NextResponse.redirect(login)
  }
  if (isSignedIn && AUTH_PAGES.includes(pathname)) {
    const { data: current } = await supabase.auth.getUser()
    if (!current.user) return response
    const home = request.nextUrl.clone()
    home.pathname = '/onboarding'
    home.search = ''
    return NextResponse.redirect(home)
  }
  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|widget.js|api/widget|api/inbound|api/stripe/webhook|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
