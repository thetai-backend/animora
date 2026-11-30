import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ROLE_META, setSessionCookie } from "@/lib/auth";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { getZodErrorMessage, registerSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getZodErrorMessage(parsed.error, "Thông tin đăng ký chưa hợp lệ.") },
        { status: 400 }
      );
    }

    const { fullName, email, phone, password, otpCode } = parsed.data;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "Email này đã tồn tại trên hệ thống." },
        { status: 409 }
      );
    }

    const validOtp = await prisma.otpCode.findFirst({
      where: {
        email,
        code: otpCode,
        purpose: "REGISTER",
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!validOtp) {
      return NextResponse.json(
        { error: "Mã OTP không chính xác hoặc đã hết hạn. Vui lòng bấm gửi lại mã." },
        { status: 400 }
      );
    }

    // 1. Đồng bộ tài khoản lên Supabase Auth (nếu đã cấu hình)
    if (isSupabaseServerConfigured()) {
      try {
        const supabase = await createClient();
        await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              fullName,
              phone: phone || null,
              role: "CUSTOMER",
            },
          },
        });
      } catch (sbErr) {
        console.warn("Lưu ý: Không thể đồng bộ Supabase signUp lúc này:", sbErr);
      }
    }

    // 2. Tạo bản ghi User trong cơ sở dữ liệu hệ thống
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName,
        phone: phone || null,
        role: "CUSTOMER",
        isActive: true,
        emailVerified: true,
      },
    });

    await prisma.otpCode.update({
      where: { id: validOtp.id },
      data: { used: true },
    });

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: "CUSTOMER",
    });

    return NextResponse.json({
      ok: true,
      message: "Đăng ký tài khoản thành công!",
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: "CUSTOMER",
      },
      redirectTo: ROLE_META.CUSTOMER.dashboardPath,
    });
  } catch (error) {
    console.error("Lỗi đăng ký:", error);
    return NextResponse.json(
      { error: "Không thể hoàn tất đăng ký. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
