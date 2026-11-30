import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/auth";

describe("auth JWT session helpers", () => {
  it("ký và xác thực JWT hợp lệ cho phiên đăng nhập", async () => {
    const payload = {
      userId: "user_123",
      email: "bacsi@animora.vn",
      fullName: "BS. Lê Hoàng Nam",
      role: "DOCTOR" as const,
    };

    const token = await signSessionToken(payload);
    expect(typeof token).toBe("string");
    expect(token.split(".")).toHaveLength(3);

    const decoded = await verifySessionToken(token);
    expect(decoded).toEqual(payload);
  });

  it("từ chối token bị chỉnh sửa hoặc không hợp lệ", async () => {
    const token = await signSessionToken({
      userId: "user_1",
      email: "khach@animora.vn",
      fullName: "Khách Hàng",
      role: "CUSTOMER",
    });

    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1]}.invalid_signature`;

    expect(await verifySessionToken(tampered)).toBeNull();
    expect(await verifySessionToken("not-a-jwt-token")).toBeNull();
    expect(await verifySessionToken("")).toBeNull();
  });
});
