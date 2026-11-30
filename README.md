<div align="center">

# 🐾 ANIMORA — Hệ thống Quản lý Vận hành Phòng khám Thú y Toàn diện (Desktop Web)

**Hợp nhất Trải nghiệm Khách hàng (Public Lookbook & Đặt lịch) · Bệnh án Điện tử S.O.A.P · Quầy Thu ngân POS VietQR · Kho Đa lô FEFO trong một nền tảng duy nhất.**



[![Next.js](https://img.shields.io/badge/Next.js-15.3.1-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.1.0-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.1.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma_ORM-6.6.0-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![SQLite](https://img.shields.io/badge/SQLite-Local_Ready-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Three.js](https://img.shields.io/badge/React_Three_Fiber-9.8.2-0F766E?style=for-the-badge&logo=three.js&logoColor=white)](https://docs.pmnd.rs/react-three-fiber)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-12.6.3-F97316?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![GSAP](https://img.shields.io/badge/GSAP-3.15.1-88CE02?style=for-the-badge&logo=greensock&logoColor=black)](https://gsap.com/)

</div>

---

## 📑 Mục lục (Table of Contents)

1. [Tổng quan Dự án & Phạm vi Vận hành](#2-tổng-quan-dự-án--phạm-vi-vận-hành)
2. [Hướng dẫn Cài đặt, Nạp dữ liệu Danh mục & Khởi chạy cục bộ](#3-hướng-dẫn-cài-đặt-nạp-dữ-liệu-danh-mục--khởi-chạy-cục-bộ)
3. [Chạy bằng Docker (All-in-One)](#4-chạy-bằng-docker-all-in-one)

---

## 2. Tổng quan Dự án & Phạm vi Vận hành

### Bài toán thực tế giải quyết

Các phòng khám thú y hiện nay thường bị phân mảnh công cụ: website quảng cáo tách rời sổ lịch giấy/Zalo, bác sĩ ghi bệnh án rời rạc khó tra cứu tiền sử, quầy thu ngân tính tiền thủ công dễ lệch tồn kho thuốc–shop và khó đối soát doanh thu cuối ca.

**ANIMORA** giải quyết triệt để bằng cách hợp nhất **3 trụ cột vận hành cốt lõi** trên cùng một cơ sở dữ liệu nhất quán:

1. **Trang Quảng cáo Chuẩn Thương hiệu & Đặt lịch Trực tuyến (Y tế + Spa/Grooming):** Hiển thị bảng giá niêm yết cố định, thư viện sản phẩm Shop dạng *Interactive Lookbook* siêu chi tiết, đội ngũ bác sĩ 2.5D, chương trình ưu đãi đồng bộ từ CMS, bản đồ Google Maps và hệ thống đặt lịch thông minh theo slot 30 phút.
2. **Tiếp nhận & Khám chữa bệnh Chuẩn Thú y (Bệnh án S.O.A.P):** Điều phối lịch trực xoay ca, check-in chống trùng phiếu, tiếp nhận ca cấp cứu/vãng lai theo trạng thái trực thực tế của bác sĩ, ghi bệnh án S.O.A.P thuần văn bản 2 cột, khóa cứng pháp lý sau thanh toán và tự động nhắc lịch tái khám/tiêm phòng.
3. **Quầy Thu ngân POS, VietQR & Quản lý Kho Hợp nhất Đa lô (FEFO):** Gộp hóa đơn khám + sản phẩm Shop, chỉnh sửa thuốc có **Audit Log**, cộng dồn đa khuyến mãi theo đúng thứ tự kế toán, thanh toán Tiền mặt hoặc VietQR tĩnh tự điền số tiền, trừ kho tự động theo hạn sử dụng gần nhất (**FEFO**), in ấn chuẩn khổ **A4**, đối soát chốt ca cuối ngày và báo cáo doanh thu đa chiều.

### Đặc thù Kiến trúc & Phạm vi Triển khai

| Tiêu chí | Đặc tả thực tế trong ANIMORA |
| :--- | :--- |
| **Nền tảng mục tiêu** | **Desktop Web** tối ưu chuyên sâu cho màn hình máy tính từ **`1280px+`** (không đánh đổi mật độ thông tin y khoa sang bố cục mobile). |
| **Quy mô cơ sở** | Vận hành chuyên biệt cho **1 cơ sở phòng khám duy nhất** (mẫu dữ liệu: *128 Nguyễn Thị Minh Khai, P. Võ Thị Sáu, Q.3, TP. HCM*). |
| **Khung giờ & Slot** | Mở cửa **`07:00 – 20:00`** hàng ngày, chia ô đặt lịch mặc định **`30 phút`**. |
| **Cơ chế 2 ca trực xoay vòng** | **Ca sáng (`07:00 – 13:30`)** và **Ca chiều (`13:30 – 20:00`)** đảm bảo phòng khám trực xuyên trưa; tích hợp công tắc **bật/tắt khung Nghỉ trưa (`12:00 – 13:30`)** ngay tại cổng Lễ tân (`ClinicSettings.lunchBreakEnabled`). |

### Các Điểm nhấn Kiến trúc Khác biệt

- **Cô lập hoàn toàn dữ liệu Khách vãng lai (Guest Isolation):** Khách đặt lịch không cần tài khoản sẽ nhận mã `ANM-xxxx` để tự tra cứu/hủy qua SĐT. Hệ thống **tuyệt đối không** tạo bản ghi rác trong bảng `User` hay `Pet` — dữ liệu khách vãng lai chỉ đính kèm dạng snapshot trên `Booking`, `BookingPet`, `Invoice`, và vẫn lưu bệnh án vào `MedicalRecord` để Quản lý kiểm soát chuyên môn.
- **Shop Tham khảo — Không Giỏ hàng Online:** Trang quảng cáo loại bỏ hoàn toàn giỏ hàng giao tận nhà nhằm đảm bảo bác sĩ/nhân viên tư vấn đúng thể trạng thú cưng trực tiếp tại quầy. Thay vào đó, người dùng được trải nghiệm kính lúp soi bao bì (`2.25×`) và 5 thẻ thông tin chuyên sâu (*Thành phần, Công dụng, Đối tượng, Hướng dẫn dùng, Bảo quản*) cùng nhãn tồn kho thực tế.
- **Trừ kho FEFO & Khóa cứng Bệnh án trong 1 Transaction Nguyên tử:** Kho chỉ thực sự trừ hàng tại khoảnh khắc Lễ tân bấm **"Xác nhận đã thu"** — đồng thời trừ theo lô có `expiryDate` gần nhất trước (`FEFO`), khóa cứng bệnh án S.O.A.P (`isLocked = true`) và đóng trạng thái lịch hẹn trong duy nhất một `prisma.$transaction`.
- **Bảo toàn Dữ liệu Lịch sử & Nhân văn:** Nhân sự nghỉ việc áp dụng **Xóa mềm** (`isActive = false`), giữ nguyên toàn bộ bệnh án và hóa đơn cũ; Thú cưng có trạng thái **`DECEASED` ("Đã mất")** tự động ngắt 100% email/nhắc hẹn chăm sóc để tránh gây tổn thương cảm xúc cho chủ nuôi.

---

## 3. Hướng dẫn Cài đặt, Nạp dữ liệu Danh mục & Khởi chạy cục bộ

### 1. Cài đặt thư viện & biến môi trường

Yêu cầu **Node.js 20+** và **npm**:

```bash
# Cài đặt dependencies
npm install

# Tạo file biến môi trường từ mẫu (không commit file .env thật lên Git)
cp .env.example .env
```

Mở `.env` và thiết lập khóa `AUTH_SECRET` mạnh trước khi triển khai thực tế.

### 2. Khởi tạo cơ sở dữ liệu & Nạp dữ liệu danh mục

```bash
# Đồng bộ schema SQLite và sinh Prisma Client
npx prisma generate
npm run db:push

# Khởi tạo database sạch (1 tài khoản Quản lý + cấu hình phòng khám cơ bản)
npm run db:seed

# Nạp dữ liệu danh mục chân thực (12 dịch vụ Y tế & Spa, 16 sản phẩm Shop/Kho, 18 lô FEFO có 2 lô cận date, 3 sự kiện ưu đãi)
# Lệnh chạy lặp lại an toàn (idempotent) và TUYỆT ĐỐI bảo toàn bảng User
npm run seed:catalog
```

> **Dọn sạch dữ liệu về trạng thái trắng:** Khi cần xóa toàn bộ dữ liệu nghiệp vụ và chỉ giữ lại 1 tài khoản Quản lý, chạy `npm run db:clean`.

### 3. Khởi chạy phát triển & Build Production

```bash
# Chế độ phát triển (Development)
npm run dev

# Kiểm tra kiểu TypeScript & Build Production
npx tsc --noEmit
npm run build
npm run start
```

Truy cập ứng dụng tại **http://localhost:3000** và đăng nhập quản trị tại **http://localhost:3000/dang-nhap**.

---

## 4. Chạy bằng Docker (All-in-One)

Toàn bộ ứng dụng **ANIMORA** (Next.js Standalone Frontend + Backend API + Prisma + SQLite Database đã nạp sẵn dữ liệu mẫu + tài nguyên tĩnh) được đóng gói gọn trong **duy nhất 1 Docker Container** với volume bền vững lưu dữ liệu phòng khám tại `./docker-data/animora.db`.

### 1. Khởi chạy chỉ bằng 1 lệnh

Yêu cầu cài sẵn [Docker Desktop](https://www.docker.com/products/docker-desktop/) (hoặc Docker Engine + Docker Compose v2). Không cần cài Node.js, Prisma hay tạo sẵn file `.env`:

```bash
docker compose up -d --build
```

Sau khi container khởi động (khoảng 10–20 giây ở lần chạy đầu tiên):
- Truy cập ứng dụng tại: **http://localhost:3000**
- Kiểm tra sức khỏe (Healthcheck): **http://localhost:3000/api/health** → trả về `{"status":"ok","app":"ANIMORA"}`
- Ở lần chạy đầu tiên, `docker-entrypoint.mjs` tự động sao chép database mẫu đã seed sẵn vào `./docker-data/animora.db`. Các lần khởi động lại hoặc rebuild sau đó sẽ **giữ nguyên tuyệt đối** dữ liệu đang vận hành của phòng khám.

> **Tùy chọn biến môi trường:** Nếu muốn cấu hình thêm `AUTH_SECRET`, `APP_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY` hoặc `SMTP_*`, chỉ cần tạo file `.env` ngay thư mục gốc dự án — `docker-compose.yml` sẽ tự động nạp (và luôn cố định `DATABASE_URL=file:/app/data/animora.db` bên trong container).

### 2. Xem log & quản lý container

```bash
# Xem log trực tiếp của container
docker compose logs -f animora

# Kiểm tra trạng thái container & healthcheck
docker compose ps

# Dừng container (không mất dữ liệu SQLite)
docker compose down

# Dừng và rebuild lại khi có cập nhật mã nguồn (vẫn giữ nguyên ./docker-data/animora.db)
docker compose up -d --build
```

### 3. Sao lưu & khôi phục dữ liệu SQLite hàng ngày

Toàn bộ dữ liệu phòng khám (khách hàng, thú cưng, lịch hẹn, bệnh án S.O.A.P, hóa đơn, kho FEFO) nằm trong duy nhất file **`./docker-data/animora.db`**:

```bash
# Sao lưu nhanh (Linux / macOS / Git Bash)
cp docker-data/animora.db "backup-animora-$(date +%Y%m%d-%H%M).db"

# Sao lưu nhanh (Windows PowerShell)
Copy-Item .\docker-data\animora.db ".\backup-animora-$(Get-Date -Format 'yyyyMMdd-HHmm').db"
```

Để khôi phục từ bản sao lưu:
```bash
docker compose down
# Ghi đè file backup vào docker-data/animora.db rồi bật lại
docker compose up -d
```

### 4. Xuất file `.tar` mang sang máy tính khác (Offline / Không cần build lại)

Trên máy đã build xong image `animora-clinic:latest`:

```bash
# Xuất Docker image ra file .tar
docker save -o animora-clinic-allinone.tar animora-clinic:latest
```

Copy 2 file **`animora-clinic-allinone.tar`** và **`docker-compose.yml`** sang máy tính mới (có thể copy thêm thư mục `docker-data/` nếu muốn mang theo dữ liệu hiện có), sau đó chạy trên máy mới:

```bash
# Nạp image từ file .tar
docker load -i animora-clinic-allinone.tar

# Khởi chạy ngay lập tức (không cần build lại hay tải thư viện từ Internet)
docker compose up -d --no-build
```
