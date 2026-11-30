import { describe, expect, it, vi, afterEach } from "vitest";
import {
  addMinutesToTime,
  generateBookingCode,
  generateShortCode,
  getShiftRange,
  isBookingLate20Min,
  minutesToTime,
  rangesOverlap,
  timeToMinutes,
} from "@/lib/booking-utils";

describe("booking-utils time & slot helpers", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("chuyển đổi qua lại giữa HH:mm và số phút chính xác", () => {
    expect(timeToMinutes("07:30")).toBe(450);
    expect(minutesToTime(450)).toBe("07:30");
    expect(addMinutesToTime("08:30", 60)).toBe("09:30");
    expect(addMinutesToTime("13:00", 30)).toBe("13:30");
  });

  it("kiểm tra trùng khoảng thời gian (rangesOverlap) chính xác kể cả ranh giới", () => {
    // Liền kề không trùng
    expect(rangesOverlap(480, 510, 510, 540)).toBe(false);
    // Chồng lấn một phần
    expect(rangesOverlap(480, 540, 510, 570)).toBe(true);
    // Bao trùm hoàn toàn
    expect(rangesOverlap(480, 600, 510, 540)).toBe(true);
  });

  it("trả về khoảng giờ đúng theo ca trực", () => {
    expect(getShiftRange("MORNING")).toEqual({ start: 420, end: 810 });
    expect(getShiftRange("AFTERNOON")).toEqual({ start: 810, end: 1200 });
    expect(getShiftRange("FULL")).toEqual({ start: 420, end: 1200 });
  });

  it("sinh mã booking và mã phiếu ngắn đúng định dạng", () => {
    expect(generateBookingCode()).toMatch(/^ANM-\d{4}$/);
    expect(generateShortCode("INV")).toMatch(/^INV-\d{4}-\d{4}$/);
  });

  it("phát hiện quá giờ 20 phút (Rule 4) chỉ khi booking CONFIRMED", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 9, 25, 0)); // 2026-11-28 09:25:00

    expect(isBookingLate20Min("2026-11-28", "09:00", "CONFIRMED")).toBe(true);
    expect(isBookingLate20Min("2026-11-28", "09:10", "CONFIRMED")).toBe(false);
    expect(isBookingLate20Min("2026-11-28", "09:00", "CHECKED_IN")).toBe(false);
    expect(isBookingLate20Min("2026-11-28", "09:00", "CANCELLED")).toBe(false);
  });
});
