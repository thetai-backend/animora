import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ROLE_META, setSessionCookie, UserRole } from "@/lib/auth";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { getZodErrorMessage, loginSchema } from "@/lib/validations";

// Chống brute-force đăng nhập: Khóa tạm 5 phút nếu gõ sai mật khẩu quá 5 lần
const loginAttemptsMap = new Map<string, { count: number; lockUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const clientIp = request.headers.get("x-forwarded-for") || "local-ip";
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getZodErrorMessage(parsed.error, "Vui lòng nhập đầy đủ Email và Mật khẩu.") },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const key = `${clientIp}_${email}`;
    const now = Date.now();
    const attemptRecord = loginAttemptsMap.get(key);

    if (attemptRecord && attemptRecord.lockUntil > now) {
      const waitMinutes = Math.ceil((attemptRecord.lockUntil - now) / 60000);
      return NextResponse.json(
        {
          error: `Tài khoản tạm thời bị khóa do nhập sai mật khẩu quá ${MAX_ATTEMPTS} lần. Vui lòng thử lại sau ${waitMinutes} phút.`,
        },
        { status: 429 }
      );
    }

    // 1. Thử xác thực qua Supabase Auth (nếu đã cấu hình)
    if (isSupabaseServerConfigured()) {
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

          loginAttemptsMap.delete(key);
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
    }

    // 2. Fallback: Kiểm tra tài khoản nội bộ (Seed / Local Auth)
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { error: "Email hoặc mật khẩu chưa chính xác." },
        { status: 401 }
      );
    }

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
      const currentCount = (attemptRecord?.count || 0) + 1;
      const isLocked = currentCount >= MAX_ATTEMPTS;
      loginAttemptsMap.set(key, {
        count: currentCount,
        lockUntil: isLocked ? now + LOCK_DURATION_MS : 0,
      });

      const remaining = MAX_ATTEMPTS - currentCount;
      const errorMsg = isLocked
        ? `Nhập sai mật khẩu ${MAX_ATTEMPTS} lần liên tiếp. Tài khoản bị tạm khóa 5 phút.`
        : `Email hoặc mật khẩu chưa chính xác. Bạn còn ${remaining} lần thử trước khi bị khóa tạm.`;

      return NextResponse.json(
        { error: errorMsg },
        { status: isLocked ? 429 : 401 }
      );
    }

    loginAttemptsMap.delete(key);
    const role = user.role as UserRole;

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role,
    });

    return NextResponse.json({
      ok: true,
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
      { error: "Có lỗi xảy ra khi đăng nhập. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
