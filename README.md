# ANIMORA — Hệ thống Quản lý Phòng khám Thú y & Spa Thú cưng

**ANIMORA** là nền tảng Web Fullstack (Next.js 15 App Router + Prisma ORM + SQLite/PostgreSQL) tích hợp **Trợ lý ảo AI Copilot (Google Gemini)**, số hóa toàn diện quy trình vận hành phòng khám thú y từ đặt lịch trực tuyến đến khám lâm sàng **S.O.A.P**, thu ngân **POS (Tiền mặt / VietQR)** và quản lý kho đa lô **FEFO**.

---

## 1. Kiến trúc & Công nghệ cốt lõi

| Thành phần | Công nghệ sử dụng |
| :--- | :--- |
| **Framework & Runtime** | Next.js 15.3 (App Router, Standalone Build), React 19, TypeScript 5.8 |
| **Giao diện & Hiệu ứng** | Tailwind CSS v4, Framer Motion, GSAP Preloader, Lenis Smooth Scroll, Three.js 3D (`HeroClayScene`), Recharts |
| **Cơ sở dữ liệu & ORM** | SQLite + Prisma ORM v6 (hỗ trợ chuyển đổi PostgreSQL) |
| **Xác thực & Bảo mật** | Dual Auth: Supabase Auth (OAuth/Email) + JWT HS256 (`jose`), `bcryptjs`, HttpOnly Cookies, RBAC Edge/API Middleware (`src/middleware.ts`), OWASP Security Headers, Rate Limiting |
| **Validation đầu vào** | Zod (`src/lib/validations.ts`) |
| **Trí tuệ nhân tạo (AI)** | Google Gemini API (`@google/generative-ai`) + Rule-based Hybrid Fallback offline |
| **Kiểm thử & Chất lượng** | Vitest (`npm test`), ESLint 9 (`npm run lint`), TypeScript Strict (`npx tsc --noEmit`) |
| **Hạ tầng & CI/CD** | Multi-stage Docker (`Dockerfile`, `docker-compose.yml`, `/api/health`), GitHub Actions (`.github/workflows/ci.yml`) |

---

## 2. Các phân hệ & Vai trò (RBAC)

1. **Public Web & Khách vãng lai:**
   - Trang chủ giới thiệu (`/`), bảng giá cố định Y tế/Spa, thư viện sản phẩm Shop tham khảo, danh sách bác sĩ & bản đồ.
   - Đặt lịch trực tuyến đa thú cưng tự động khóa slot 30 phút (`/dat-lich`), tra cứu & tự hủy bằng Mã booking + SĐT (`/tra-cuu`).
   - Trợ lý ảo AI Copilot hỗ trợ tư vấn, tìm sản phẩm theo loài, đàm phán khung giờ trống và tự điền 100% phiếu hẹn.
2. **Khách hàng thành viên (`/tai-khoan`):** Đăng ký qua OTP Email, quản lý hồ sơ thú cưng (trạng thái `ALIVE` / `DECEASED` tự ngắt email nhắc lịch), theo dõi bệnh án S.O.A.P.
3. **Lễ tân (`/le-tan`):** Tiếp nhận check-in / ca cấp cứu walk-in, điều phối lịch trực bác sĩ & xử lý cảnh báo nghỉ đột xuất, thu ngân POS (cộng dồn khuyến mãi, Tiền mặt / VietQR tĩnh, in hóa đơn & bảng chốt ca A4 `/in/chot-ca`).
4. **Bác sĩ (`/bac-si`):** Không gian khám bệnh S.O.A.P 2 cột thuần văn bản, kê đơn xem trực tiếp tồn kho, tự khóa cứng bệnh án sau khi POS thu tiền (hỗ trợ ghi chú bổ sung Addendum).
5. **Quản lý (`/quan-ly`):** Quản trị nhân sự (xóa mềm `isActive`), kho đa lô **FEFO** (cảnh báo cận hạn `< 30 ngày`, bán âm tạm thời, xuất nội bộ & xuất hủy), hủy hóa đơn & **trả hàng Shop từng phần** (`PARTIAL_SHOP_RETURN`), khuyến mãi, CMS & dashboard biểu đồ Recharts + báo cáo chốt ca doanh thu.

---

## 3. Hướng dẫn cài đặt & Chạy dự án

### Cách 1: Chạy trực tiếp trên máy (Local Development)

```bash
# 1. Cài đặt dependencies
npm ci

# 2. Tạo file môi trường từ mẫu
cp .env.example .env
# (Cập nhật AUTH_SECRET và GEMINI_API_KEY nếu cần)

# 3. Khởi tạo CSDL & dữ liệu mẫu
npx prisma generate
npx prisma db push
npm run db:seed

# 4. Chạy server development
npm run dev
```

Truy cập: `http://localhost:3000`

### Cách 2: Chạy đóng gói bằng Docker (Production)

```bash
# Build và khởi chạy container kèm persistent SQLite volume (./docker-data)
docker compose up -d --build

# Kiểm tra trạng thái healthcheck (/api/health)
docker compose ps
```

---

## 4. Kiểm thử & Đảm bảo chất lượng (QA & CI)

```bash
# Kiểm tra kiểu dữ liệu TypeScript
npx tsc --noEmit

# Kiểm tra quy chuẩn mã nguồn ESLint
npm run lint

# Chạy toàn bộ bộ Unit/API Tests (Vitest)
npm test

# Kiểm tra build production standalone
npm run build
```

Mọi commit/PR lên nhánh `main` và `develop` đều được kiểm tra tự động qua pipeline CI tại `.github/workflows/ci.yml`.

---

## 5. Tài khoản Demo mặc định (Seed Data)

| Vai trò | Email | Mật khẩu | Đường dẫn |
| :--- | :--- | :--- | :--- |
| **Quản lý** | `quanly@animora.vn` | `Animora@123` | `/quan-ly` |
| **Lễ tân** | `letan@animora.vn` | `Animora@123` | `/le-tan` |
| **Bác sĩ** | `bacsi@animora.vn` | `Animora@123` | `/bac-si` |
| **Khách hàng** | `khachhang@animora.vn` | `Animora@123` | `/tai-khoan` |

---

## 6. Tài liệu Công nghệ Phần mềm (`docs/SE_Reports_Animora/`)

Thư mục `docs/SE_Reports_Animora/` lưu trữ trọn bộ 16 tài liệu chuẩn quy trình Scrum/CNPM:
- `Animora-SE-01-Proposal-ver1.0.docx` đến `Animora-SE-13-ProjectConfigurationManagement-ver1.0.docx`
- `Animora-Comprehensive-Software-Development-Report-ver2.0.docx`
- `Animora-Security-Hardening-Report-ver1.0.docx`
