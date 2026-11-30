import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string({ error: "Vui lòng nhập Email." })
    .trim()
    .toLowerCase()
    .email("Địa chỉ Email không hợp lệ."),
  password: z
    .string({ error: "Vui lòng nhập Mật khẩu." })
    .min(1, "Vui lòng nhập đầy đủ Email và Mật khẩu."),
});

export const sendOtpSchema = z.object({
  email: z
    .string({ error: "Vui lòng nhập địa chỉ Email." })
    .trim()
    .toLowerCase()
    .email("Vui lòng nhập địa chỉ Email hợp lệ."),
});

export const registerSchema = z.object({
  fullName: z
    .string({ error: "Vui lòng nhập họ tên đầy đủ." })
    .trim()
    .min(2, "Vui lòng nhập họ tên đầy đủ (tối thiểu 2 ký tự)."),
  email: z
    .string({ error: "Địa chỉ Email không hợp lệ." })
    .trim()
    .toLowerCase()
    .email("Địa chỉ Email không hợp lệ."),
  phone: z.string().trim().optional().default(""),
  password: z
    .string({ error: "Vui lòng nhập mật khẩu." })
    .min(6, "Mật khẩu cần có ít nhất 6 ký tự."),
  otpCode: z
    .string({ error: "Vui lòng nhập mã OTP." })
    .trim()
    .regex(/^\d{6}$/, "Vui lòng nhập đầy đủ mã OTP gồm 6 chữ số."),
});

export const posPaySchema = z.object({
  paymentMethod: z.enum(["CASH", "VIETQR"], {
    error: "Vui lòng chọn 1 phương thức thanh toán: Tiền mặt hoặc Chuyển khoản VietQR",
  }),
  eventPromoId: z.string().trim().nullable().optional(),
  couponCode: z.string().trim().nullable().optional(),
  cashReceived: z.coerce.number().nonnegative().optional(),
});

export const bookingPetSchema = z.object({
  petId: z.string().trim().optional(),
  guestPetName: z.string().trim().optional(),
  guestPetSpecies: z.string().trim().optional(),
  guestPetBreed: z.string().trim().optional(),
  guestPetNote: z.string().trim().optional(),
  serviceIds: z.array(z.string().trim().min(1)).default([]),
});

export const createBookingSchema = z.object({
  bookingDate: z
    .string({ error: "Vui lòng chọn ngày đặt lịch" })
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày đặt lịch phải đúng định dạng YYYY-MM-DD"),
  startTime: z
    .string({ error: "Vui lòng chọn khung giờ đặt lịch" })
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Khung giờ phải đúng định dạng HH:mm"),
  doctorId: z.string().trim().nullable().optional(),
  customerId: z.string().trim().nullable().optional(),
  forceGuest: z.boolean().optional(),
  guestName: z.string().trim().optional(),
  guestPhone: z.string().trim().optional(),
  guestEmail: z.string().trim().optional(),
  notes: z.string().trim().nullable().optional(),
  pets: z
    .array(bookingPetSchema)
    .min(1, "Vui lòng chọn ít nhất 1 thú cưng và dịch vụ"),
});

/**
 * Helper trích xuất thông báo lỗi đầu tiên từ ZodError để phản hồi API thân thiện.
 */
export function getZodErrorMessage(err: z.ZodError, fallback = "Dữ liệu đầu vào không hợp lệ."): string {
  return err.issues[0]?.message || fallback;
}
