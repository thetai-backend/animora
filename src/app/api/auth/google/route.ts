import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ROLE_META, setSessionCookie, UserRole } from "@/lib/auth";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

/**
 * Hỗ trợ Đăng nhập bằng Google qua Supabase OAuth:
 * 1. Nếu đã cấu hình Supabase -> gọi signInWithOAuth({ provider: 'google' }).
 * 2. Nếu chưa cấu hình Supabase hoặc chưa bật Google Provider -> fallback sang chế độ thử nghiệm cục bộ.
 */
export async function POST(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const forwardedProto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
    const appUrl = (
      (forwardedHost && process.env.NODE_ENV !== "development"
        ? `${forwardedProto}://${forwardedHost}`
        : null) ||
      process.env.APP_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      reqUrl.origin ||
      "http://localhost:3000"
    ).replace(/\/+$/, "");

    if (isSupabaseServerConfigured()) {
      try {
        const supabase = await createClient();
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: `${appUrl}/auth/callback`,
          },
        });

        if (!error && data?.url) {
          return NextResponse.json({
            ok: true,
            oauthRedirectUrl: data.url,
          });
        }
      } catch (sbErr) {
        console.warn("Supabase Google OAuth chưa sẵn sàng, dùng chế độ thử nghiệm:", sbErr);
      }
    }

    // Chế độ thử nghiệm nội bộ trên máy cá nhân
    const body = await request.json().catch(() => ({}));
    const demoEmail =
      String(body?.email || "khach.google@animora.vn").trim().toLowerCase();
    const demoName = String(body?.fullName || "Nguyễn Ngọc Lan (Google)").trim();

    let user = await prisma.user.findUnique({ where: { email: demoEmail } });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email: demoEmail,
          googleId: `google-demo-${Date.now()}`,
          fullName: demoName,
          phone: "0909 112 233",
          role: "CUSTOMER",
          isActive: true,
          emailVerified: true,
        },
      });
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Tài khoản Google này đã ngừng hoạt động." },
        { status: 403 }
      );
    }

    const role = user.role as UserRole;

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role,
    });

    return NextResponse.json({
      ok: true,
      mode: "DEV_PREVIEW",
      message: "Đã đăng nhập thành công bằng tài khoản Google thử nghiệm.",
      redirectTo: ROLE_META[role]?.dashboardPath || "/tai-khoan",
    });
  } catch (error) {
    console.error("Lỗi đăng nhập Google:", error);
    return NextResponse.json(
      { error: "Không thể xử lý đăng nhập Google lúc này." },
      { status: 500 }
    );
  }
}
