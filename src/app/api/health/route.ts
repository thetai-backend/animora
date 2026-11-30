import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Healthcheck endpoint phục vụ Docker HEALTHCHECK & giám sát hệ thống.
 * Kiểm tra trạng thái ứng dụng và kết nối thực tế tới CSDL qua Prisma.
 */
export async function GET() {
  const timestamp = new Date().toISOString();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        status: "ok",
        app: "ANIMORA",
        database: "connected",
        timestamp,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Healthcheck] Lỗi kết nối cơ sở dữ liệu:", error);
    return NextResponse.json(
      {
        status: "error",
        app: "ANIMORA",
        database: "disconnected",
        timestamp,
      },
      { status: 503 }
    );
  }
}
