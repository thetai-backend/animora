import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
  // Chống tấn công Clickjacking (không cho nhúng iframe vào trang khác)
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  // Chống MIME-sniffing (ngăn trình duyệt tự ý đoán định dạng file)
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  // Bảo vệ thông tin URL giới thiệu (Referrer) khi chuyển trang
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  // Vô hiệu hóa các API phần cứng không dùng để bảo vệ quyền riêng tư
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  // Bật cơ chế phòng vệ XSS cho các trình duyệt kế thừa
  {
    key: "X-XSS-Protection",
    value: "1; mode=block",
  },
];

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(process.cwd()),
  outputFileTracingIncludes: {
    "/**": ["./node_modules/.prisma/client-animora/**/*"],
  },
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["@prisma/client", ".prisma/client-animora"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
