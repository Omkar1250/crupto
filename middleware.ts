import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const response     = NextResponse.next();

  // ── Block common attack paths ───────────────────────────────────────────
  const blocked = [
    "/wp-admin", "/wp-login", "/.env", "/config", "/server-status",
    "/phpmyadmin", "/.git", "/admin.php", "/xmlrpc.php",
  ];
  if (blocked.some(b => pathname.toLowerCase().startsWith(b))) {
    return new NextResponse("Not found", { status: 404 });
  }

  // ── Admin route protection ──────────────────────────────────────────────
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    const session = request.cookies.get("admin_session");
    if (!session?.value) {
      const url = new URL("/admin/login", request.url);
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  }

  // ── Force HTTPS in production ───────────────────────────────────────────
  if (
    process.env.NODE_ENV === "production" &&
    request.headers.get("x-forwarded-proto") === "http"
  ) {
    return NextResponse.redirect(
      `https://${request.headers.get("host")}${request.nextUrl.pathname}`,
      301
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.png|.*\\.jpg|.*\\.svg).*)",
  ],
};
