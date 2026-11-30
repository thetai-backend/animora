import { NextRequest, NextResponse } from "next/server";
import {
  ROLE_META,
  SESSION_COOKIE_NAME,
  UserRole,
  verifySessionToken,
} from "@/lib/session-token";
import { updateSession } from "@/lib/supabase/middleware";

const PROTECTED_PREFIXES: { prefix: string; allowedRoles: UserRole[] }[] = [
  // Page routes
  { prefix: "/quan-ly", allowedRoles: ["MANAGER"] },
  { prefix: "/le-tan", allowedRoles: ["RECEPTIONIST", "MANAGER"] },
  { prefix: "/bac-si", allowedRoles: ["DOCTOR", "MANAGER"] },
  { prefix: "/tai-khoan", allowedRoles: ["CUSTOMER", "MANAGER", "RECEPTIONIST", "DOCTOR"] },
  { prefix: "/in", allowedRoles: ["CUSTOMER", "MANAGER", "RECEPTIONIST", "DOCTOR"] },

  // Internal API routes (Defense-in-Depth RBAC — trả về JSON 401/403)
  { prefix: "/api/manager", allowedRoles: ["MANAGER"] },
  { prefix: "/api/doctor", allowedRoles: ["DOCTOR", "MANAGER"] },
  { prefix: "/api/reception", allowedRoles: ["RECEPTIONIST", "MANAGER"] },
  { prefix: "/api/pos", allowedRoles: ["RECEPTIONIST", "MANAGER"] },
  { prefix: "/api/reports", allowedRoles: ["MANAGER", "RECEPTIONIST"] },
  { prefix: "/api/inventory", allowedRoles: ["MANAGER", "RECEPTIONIST", "DOCTOR"] },
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApiRoute = pathname.startsWith("/api/");

  // Làm mới session Supabase nếu được cấu hình
  const { supabaseResponse, user } = await updateSession(request);

  const matchedRule = PROTECTED_PREFIXES.find((rule) =>
    pathname.startsWith(rule.prefix)
  );

  if (!matchedRule) {
    return supabaseResponse;
  }

  // 1. Kiểm tra Supabase Auth user
  if (user) {
    const role = (user.user_metadata?.role as UserRole) || "CUSTOMER";
    if (!matchedRule.allowedRoles.includes(role)) {
      if (isApiRoute) {
        return NextResponse.json(
          { error: "Tài khoản của bạn không có quyền truy cập API này (Forbidden)." },
          { status: 403 }
        );
      }
      const fallbackPath = ROLE_META[role]?.dashboardPath || "/";
      const redirectUrl = new URL(fallbackPath, request.url);
      redirectUrl.searchParams.set("notice", "khong-du-quyen");
      return NextResponse.redirect(redirectUrl);
    }
    return supabaseResponse;
  }

  // 2. Fallback: Kiểm tra cookie phiên JWT nội bộ (`animora_session`)
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (session) {
      if (!matchedRule.allowedRoles.includes(session.role)) {
        if (isApiRoute) {
          return NextResponse.json(
            { error: "Tài khoản của bạn không có quyền truy cập API này (Forbidden)." },
            { status: 403 }
          );
        }
        const fallbackPath = ROLE_META[session.role]?.dashboardPath || "/";
        const redirectUrl = new URL(fallbackPath, request.url);
        redirectUrl.searchParams.set("notice", "khong-du-quyen");
        return NextResponse.redirect(redirectUrl);
      }
      return supabaseResponse;
    }
  }

  // 3. Chưa xác thực
  if (isApiRoute) {
    return NextResponse.json(
      { error: "Chưa đăng nhập (Unauthorized). Vui lòng đăng nhập để tiếp tục." },
      { status: 401 }
    );
  }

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
    "/api/manager/:path*",
    "/api/doctor/:path*",
    "/api/reception/:path*",
    "/api/pos/:path*",
    "/api/reports/:path*",
    "/api/inventory/:path*",
  ],
};
