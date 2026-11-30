import { describe, expect, it } from "vitest";
import {
  createBookingSchema,
  getZodErrorMessage,
  loginSchema,
  posPaySchema,
  registerSchema,
  sendOtpSchema,
} from "@/lib/validations";

describe("Zod validation schemas", () => {
  it("chấp nhận dữ liệu đăng nhập hợp lệ và chuẩn hóa email", () => {
    const res = loginSchema.safeParse({
      email: "  QuanLy@Animora.VN  ",
      password: "Password@123",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.email).toBe("quanly@animora.vn");
    }
  });

  it("trả về thông báo lỗi tiếng Việt khi email hoặc OTP không hợp lệ", () => {
    const otpRes = sendOtpSchema.safeParse({ email: "invalid-email" });
    expect(otpRes.success).toBe(false);
    if (!otpRes.success) {
      expect(getZodErrorMessage(otpRes.error)).toContain("Email");
    }

    const regRes = registerSchema.safeParse({
      fullName: "Nguyễn Văn A",
      email: "user@animora.vn",
      password: "123",
      otpCode: "12ab56",
    });
    expect(regRes.success).toBe(false);
  });

  it("kiểm tra chặt phương thức thanh toán POS chỉ chấp nhận CASH hoặc VIETQR", () => {
    expect(posPaySchema.safeParse({ paymentMethod: "CASH" }).success).toBe(true);
    expect(posPaySchema.safeParse({ paymentMethod: "VIETQR" }).success).toBe(true);
    expect(posPaySchema.safeParse({ paymentMethod: "CRYPTO" }).success).toBe(false);
  });

  it("kiểm tra cấu trúc tạo lịch hẹn yêu cầu đúng định dạng ngày giờ và tối thiểu 1 thú cưng", () => {
    const valid = createBookingSchema.safeParse({
      bookingDate: "2026-12-01",
      startTime: "08:30",
      pets: [{ guestPetName: "Mochi", serviceIds: ["srv-1"] }],
    });
    expect(valid.success).toBe(true);

    const invalid = createBookingSchema.safeParse({
      bookingDate: "01/12/2026",
      startTime: "08:30",
      pets: [],
    });
    expect(invalid.success).toBe(false);
  });
});
