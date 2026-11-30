import { NextRequest, NextResponse } from "next/server";
import {
  ROLE_META,
  SESSION_COOKIE_NAME,
  UserRole,
  verifySessionToken,
} from "@/lib/session-token";
import { updateSession } from "@/lib/supabase/middleware";

const PROTECTED_PREFIXES: { prefix: string; allowedRoles: UserRole[] }[] = [
  { prefix: "/quan-ly", allowedRoles: ["MANAGER"] },
  { prefix: "/le-tan", allowedRoles: ["RECEPTIONIST", "MANAGER"] },
  { prefix: "/bac-si", allowedRoles: ["DOCTOR", "MANAGER"] },
  { prefix: "/tai-khoan", allowedRoles: ["CUSTOMER", "MANAGER", "RECEPTIONIST", "DOCTOR"] },
  { prefix: "/in", allowedRoles: ["CUSTOMER", "MANAGER", "RECEPTIONIST", "DOCTOR"] },
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Refresh Supabase session cookies
  const { supabaseResponse, user } = await updateSession(request);

  const matchedRule = PROTECTED_PREFIXES.find((rule) =>
    pathname.startsWith(rule.prefix)
  );

  // If path is not protected, allow with updated Supabase cookie headers
  if (!matchedRule) {
    return supabaseResponse;
  }

  // 1. Check Supabase authenticated user
  if (user) {
    const role = (user.user_metadata?.role as UserRole) || "CUSTOMER";

    if (!matchedRule.allowedRoles.includes(role)) {
      const fallbackPath = ROLE_META[role]?.dashboardPath || "/";
      const redirectUrl = new URL(fallbackPath, request.url);
      redirectUrl.searchParams.set("notice", "khong-du-quyen");
      return NextResponse.redirect(redirectUrl);
    }

    return supabaseResponse;
  }

  // 2. Check legacy session token fallback
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (session) {
      if (!matchedRule.allowedRoles.includes(session.role)) {
        const fallbackPath = ROLE_META[session.role]?.dashboardPath || "/";
        const redirectUrl = new URL(fallbackPath, request.url);
        redirectUrl.searchParams.set("notice", "khong-du-quyen");
        return NextResponse.redirect(redirectUrl);
      }
      return supabaseResponse;
    }
  }

  // 3. Not authenticated -> redirect to login
  const loginUrl = new URL("/dang-nhap", request.url);
  loginUrl.searchParams.set("redirect", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/quan-ly/:path*",
    "/le-tan/:path*",
    "/bac-si/:path*",
    "/tai-khoan/:path*",
    "/in/:path*",
  ],
};
