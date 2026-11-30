import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ROLE_META, setSessionCookie, UserRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ Email và Mật khẩu." },
        { status: 400 }
      );
    }

    // 1. Thử xác thực qua Supabase Auth
    try {
      const supabase = await createClient();
      const { data: sbData, error: sbError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (!sbError && sbData?.user) {
        const sbUser = sbData.user;
        let user = await prisma.user.findUnique({ where: { email } });

        if (!user) {
          const role = (sbUser.user_metadata?.role as UserRole) || "CUSTOMER";
          const fullName =
            sbUser.user_metadata?.fullName ||
            sbUser.user_metadata?.name ||
            email.split("@")[0];
          user = await prisma.user.create({
            data: {
              email,
              fullName,
              phone: sbUser.user_metadata?.phone || null,
              role,
              isActive: true,
              emailVerified: true,
            },
          });
        }

        if (!user.isActive) {
          await supabase.auth.signOut();
          return NextResponse.json(
            {
              error:
                "Tài khoản này đã ngừng hoạt động. Vui lòng liên hệ Quản lý phòng khám.",
            },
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
          provider: "supabase",
          user: {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            role,
          },
          redirectTo: ROLE_META[role]?.dashboardPath || "/",
        });
      }
    } catch (sbErr) {
      console.warn("Thử đăng nhập qua Supabase không khả dụng, chuyển fallback:", sbErr);
    }

    // 2. Fallback: Kiểm tra tài khoản nội bộ (Seed/Dev)
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { error: "Email hoặc mật khẩu chưa chính xác." },
        { status: 401 }
      );
    }

    // Rule 12: Xóa mềm nhân sự -> chặn đăng nhập nếu đã ngừng hoạt động
    if (!user.isActive) {
      return NextResponse.json(
        {
          error:
            "Tài khoản này đã ngừng hoạt động. Vui lòng liên hệ Quản lý phòng khám.",
        },
        { status: 403 }
      );
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Email hoặc mật khẩu chưa chính xác." },
        { status: 401 }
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
      provider: "database",
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role,
      },
      redirectTo: ROLE_META[role]?.dashboardPath || "/",
    });
  } catch (error) {
    console.error("Lỗi đăng nhập:", error);
    return NextResponse.json(
      { error: "Không thể đăng nhập lúc này. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
