import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SHOP_FOLDER, SINGLE_SHOP } from "@/lib/shops";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return adminGate(request);
  return shopRoute(request);
}

/**
 * With one live shop (NEXT_PUBLIC_LIVE_SHOPS, lib/shops.ts) its pages are served
 * from the root: "/shop" shows app/originals/shop. Old "/originals/..." links
 * redirect to the short address, and the other shop's addresses go home.
 */
function shopRoute(request: NextRequest) {
  if (!SINGLE_SHOP) return NextResponse.next();
  const { pathname } = request.nextUrl;
  const folder = SHOP_FOLDER[SINGLE_SHOP];
  const inFolder = (f: string) => pathname === f || pathname.startsWith(`${f}/`);
  const url = request.nextUrl.clone();

  if (inFolder(folder)) {
    url.pathname = pathname.slice(folder.length) || "/";
    return NextResponse.redirect(url, 308);
  }
  if (Object.values(SHOP_FOLDER).some(inFolder)) {
    // The other shop isn't live yet (temporary, so it can come back later).
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url, 307);
  }
  url.pathname = pathname === "/" ? folder : `${folder}${pathname}`;
  return NextResponse.rewrite(url);
}

/**
 * Admin gate: refreshes the Supabase session cookie and sends signed-out
 * visitors to /admin/login. (Admin *permission* is checked again on the
 * server in lib/admin-auth.ts and enforced by database RLS.)
 */
async function adminGate(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const isLogin = request.nextUrl.pathname === "/admin/login";
  if (!url || !key) {
    return isLogin ? response : NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  let signedIn = false;
  try {
    const { data } = await supabase.auth.getUser();
    signedIn = Boolean(data.user);
  } catch {
    signedIn = false;
  }

  if (!signedIn && !isLogin) {
    const login = new URL("/admin/login", request.url);
    login.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }
  // (Stay on login when it's explaining a problem, e.g. a non-admin account.)
  if (signedIn && isLogin && !request.nextUrl.searchParams.has("error")) {
    return NextResponse.redirect(new URL("/admin/products", request.url));
  }
  return response;
}

export const config = {
  // Pages only: not API routes, Next.js internals or files (anything with a dot).
  matcher: ["/((?!api/|_next/|__nextjs|.*\\..*).*)"],
};
