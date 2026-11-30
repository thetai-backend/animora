import { describe, expect, it, vi, beforeEach } from "vitest";

const queryRawMock = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: queryRawMock,
  },
}));

describe("GET /api/health", () => {
  beforeEach(() => {
    queryRawMock.mockReset();
  });

  it("trả về HTTP 200 khi cơ sở dữ liệu kết nối bình thường", async () => {
    queryRawMock.mockResolvedValueOnce([{ 1: 1 }]);
    const { GET } = await import("@/app/api/health/route");

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.status).toBe("ok");
    expect(json.app).toBe("ANIMORA");
    expect(json.database).toBe("connected");
  });

  it("trả về HTTP 503 khi mất kết nối cơ sở dữ liệu", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    queryRawMock.mockRejectedValueOnce(new Error("SQLite locked"));
    const { GET } = await import("@/app/api/health/route");

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.status).toBe("error");
    expect(json.database).toBe("disconnected");
    errorSpy.mockRestore();
  });
});
