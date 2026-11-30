import { describe, expect, it } from "vitest";
import { buildVietQrUrl, calculateInvoiceTotals } from "@/lib/pricing-utils";

describe("calculateInvoiceTotals (Rule 9: Cộng dồn đa khuyến mãi)", () => {
  const sampleItems = [
    { category: "MEDICAL", totalPrice: 200_000 },
    { category: "MEDICINE", totalPrice: 100_000 },
    { category: "SHOP", totalPrice: 150_000 },
  ];

  it("tính đúng tổng tiền khi không có khuyến mãi", () => {
    const res = calculateInvoiceTotals(sampleItems);
    expect(res).toEqual({
      subtotal: 450_000,
      eventDiscountAmount: 0,
      couponDiscountAmount: 0,
      totalAmount: 450_000,
    });
  });

  it("áp dụng khuyến mãi Sự kiện phạm vi MEDICAL cho cả MEDICAL và MEDICINE (không gồm SHOP)", () => {
    const res = calculateInvoiceTotals(sampleItems, {
      id: "ev1",
      code: null,
      title: "Giảm 10% Y tế",
      discountType: "PERCENT",
      discountValue: 10,
      applicableScope: "MEDICAL",
    });

    // 10% của (200k + 100k) = 30k
    expect(res.eventDiscountAmount).toBe(30_000);
    expect(res.couponDiscountAmount).toBe(0);
    expect(res.totalAmount).toBe(420_000);
  });

  it("cộng dồn đúng thứ tự: Sự kiện trước -> Coupon trên số tiền còn lại", () => {
    const res = calculateInvoiceTotals(
      [{ category: "SPA", totalPrice: 400_000 }],
      {
        id: "ev1",
        code: null,
        title: "Giảm 25% Spa",
        discountType: "PERCENT",
        discountValue: 25,
        applicableScope: "SPA",
      },
      {
        id: "cp1",
        code: "ANIMORA10",
        title: "Mã giảm 10%",
        discountType: "PERCENT",
        discountValue: 10,
        applicableScope: "ALL",
      }
    );

    // 400k - 25% (100k) = 300k; 10% của 300k = 30k; tổng = 270k
    expect(res.subtotal).toBe(400_000);
    expect(res.eventDiscountAmount).toBe(100_000);
    expect(res.couponDiscountAmount).toBe(30_000);
    expect(res.totalAmount).toBe(270_000);
  });

  it("không bao giờ trả về tổng tiền âm khi giảm giá cố định vượt quá tổng đơn", () => {
    const res = calculateInvoiceTotals(
      [{ category: "SHOP", totalPrice: 80_000 }],
      {
        id: "ev2",
        code: null,
        title: "Tặng 100k",
        discountType: "FIXED",
        discountValue: 100_000,
        applicableScope: "ALL",
      },
      {
        id: "cp2",
        code: "EXTRA50",
        title: "Giảm thêm 50k",
        discountType: "FIXED",
        discountValue: 50_000,
        applicableScope: "ALL",
      }
    );

    expect(res.eventDiscountAmount).toBe(80_000);
    expect(res.couponDiscountAmount).toBe(0);
    expect(res.totalAmount).toBe(0);
  });
});

describe("buildVietQrUrl", () => {
  it("sinh URL ảnh VietQR hợp lệ chứa số tiền và mã hóa đơn", () => {
    const url = buildVietQrUrl({
      bankCode: "MB",
      accountNumber: "08889992468",
      accountName: "ANIMORA CLINIC",
      amount: 350_000,
      invoiceCode: "INV-2026-001",
    });

    expect(url).toContain("https://img.vietqr.io/image/MB-08889992468-compact2.png");
    expect(url).toContain("amount=350000");
    expect(url).toContain("ANIMORA%20INV-2026-001");
  });

  it("làm tròn và chặn số tiền âm về 0", () => {
    const url = buildVietQrUrl({
      bankCode: "VCB",
      accountNumber: "123456",
      accountName: "TEST",
      amount: -500,
      invoiceCode: "INV-0",
    });

    expect(url).toContain("amount=0");
  });
});
