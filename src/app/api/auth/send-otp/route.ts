import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dispatchOtpNotification } from "@/lib/notifications";
import { getZodErrorMessage, sendOtpSchema } from "@/lib/validations";

// Rate limiting in-memory: 60s cooldown cho mỗi Email và IP
const otpCooldownMap = new Map<string, number>();
const OTP_COOLDOWN_MS = 60 * 1000;

export async function POST(request: Request) {
  try {
    const clientIp = request.headers.get("x-forwarded-for") || "local-ip";
    const body = await request.json();
    const parsed = sendOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: getZodErrorMessage(parsed.error, "Vui lòng nhập địa chỉ Email hợp lệ.") },
        { status: 400 }
      );
    }

    const { email } = parsed.data;

    const now = Date.now();
    const lastRequestEmail = otpCooldownMap.get(email) || 0;
    const lastRequestIp = otpCooldownMap.get(clientIp) || 0;

    if (now - lastRequestEmail < OTP_COOLDOWN_MS || now - lastRequestIp < OTP_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - (now - Math.max(lastRequestEmail, lastRequestIp))) / 1000);
      return NextResponse.json(
        { error: `Thao tác quá nhanh. Vui lòng đợi ${waitSeconds} giây trước khi yêu cầu mã OTP tiếp theo.` },
        { status: 429 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Email này đã được đăng ký tài khoản. Vui lòng chuyển sang Đăng nhập." },
        { status: 409 }
      );
    }

    // Ghi nhận cooldown
    otpCooldownMap.set(email, now);
    otpCooldownMap.set(clientIp, now);

    // Sinh mã OTP 6 chữ số ngẫu nhiên
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // Hiệu lực 5 phút

    // Vô hiệu hóa các mã OTP cũ chưa dùng của email này
    await prisma.otpCode.updateMany({
      where: { email, purpose: "REGISTER", used: false },
      data: { used: true },
    });

    await prisma.otpCode.create({
      data: {
        email,
        code,
        purpose: "REGISTER",
        expiresAt,
      },
    });

    const dispatch = await dispatchOtpNotification(email, code, "EMAIL");

    return NextResponse.json({
      ok: true,
      message: "Đã gửi mã OTP xác thực 6 số (có hiệu lực trong 5 phút).",
      mode: dispatch.mode,
      devOtpCode: dispatch.devOtpCode,
    });
  } catch (error) {
    console.error("Lỗi gửi OTP:", error);
    return NextResponse.json(
      { error: "Không thể gửi mã OTP lúc này. Vui lòng thử lại sau." },
      { status: 500 }
    );
  }
}
