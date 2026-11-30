| TRƯỜNG ĐẠI HỌC / ĐƠN VỊ PHÁT TRIỂN<br>---------------------------<br><br>**Tên đề tài:**<br>**XÂY DỰNG HỆ THỐNG QUẢN LÝ PHÒNG KHÁM THÚ Y ANIMORA**<br>**TÍCH HỢP TRỢ LÝ AI COPILOT VÀ THANH TOÁN VIETQR**<br>*(USER INTERFACE DESIGN DOCUMENT)*<br><br>Đà Nẵng, 11 – 2026 |
|---|

---

## THÔNG TIN DỰ ÁN

| Thuộc tính | Chi tiết |
| :--- | :--- |
| **Dự án viết tắt** | ANIMORA |
| **Tên dự án** | Hệ thống Quản lý Phòng khám Thú y ANIMORA (ANIMORA Clinic) |
| **Công nghệ sử dụng** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Prisma (SQLite), Supabase Auth (Google OAuth), Google Gemini AI, Recharts, Three.js |
| **URL Deploy** | `https://animora-app.duckdns.org` |
| **Lead Institution** | *(Điền tên Khoa / Trường)* |
| **Giáo viên hướng dẫn** | *(Điền họ tên, Email, SĐT)* |
| **Chủ sở hữu dự án & Chi tiết liên hệ** | *(Điền họ tên, Email, SĐT)* |
| **Thành viên nhóm** | *(Điền danh sách thành viên, Email, SĐT)* |

---

## TÊN TÀI LIỆU

| Thuộc tính | Chi tiết |
| :--- | :--- |
| **Tiêu đề tài liệu** | UserInterface Design Document |
| **Tác giả** | *(Điền tên tác giả)* |
| **Chức năng** | Thành viên nhóm phát triển |
| **Ngày** | 30/11/2026 |
| **Tên tệp** | `UserInterfaceDesign-ANIMORA.md` |
| **URL** | `https://animora-app.duckdns.org` |
| **Access** | Nội bộ dự án |

---

## LỊCH SỬ BẢN SỬA

| Version | Person | Date | Description |
| :--- | :--- | :--- | :--- |
| 1.0 | *(Tác giả)* | 30/11/2026 | Tạo tài liệu thiết kế giao diện dựa trên mã nguồn hệ thống ANIMORA |

---

## PHÊ DUYỆT TÀI LIỆU

*Cần có các chữ ký sau để phê duyệt tài liệu này*

| Vai trò | Họ và tên | Signature | Date |
| :--- | :--- | :--- | :--- |
| **Người hướng dẫn** | *(Điền tên)* | | ………/……/2026 |
| **Chủ sở hữu** | *(Điền tên)* | | ………/……/2026 |
| **Thành viên** | *(Điền tên)* | | ………/……/2026 |

---

## MỤC LỤC

1. TỔNG QUAN
   - 1.1 Mục đích
   - 1.2 Tài liệu liên quan
2. GIAO DIỆN CHI TIẾT
   - 2.1 Trang chủ (Landing Page)
   - 2.2 Xem chi tiết sản phẩm
   - 2.3 Đăng nhập
   - 2.4 Đăng ký tài khoản & Xác thực OTP
   - 2.5 Đặt lịch khám trực tuyến
   - 2.6 Tra cứu & Hủy lịch hẹn
   - 2.7 Cổng Khách hàng (Thú cưng, Lịch hẹn, Lịch sử khám, Hồ sơ cá nhân)
   - 2.8 Cổng Lễ tân — Điều phối khám & Tiếp nhận Walk-in
   - 2.9 Cổng Lễ tân — Thu ngân POS & Bán lẻ
   - 2.10 Cổng Lễ tân — Nhắc lịch tái khám, Chốt ca & Lịch trực
   - 2.11 Cổng Bác sĩ — Hàng chờ khám & Trạng thái trực
   - 2.12 Cổng Bác sĩ — Khám bệnh S.O.A.P, Kê đơn & Hồ sơ ca khám
   - 2.13 Cổng Quản lý — Báo cáo Doanh thu & Chốt ca
   - 2.14 Cổng Quản lý — Kho thông minh
   - 2.15 Cổng Quản lý — Hóa đơn & Audit Log
   - 2.16 Cổng Quản lý — Toàn bộ Hồ sơ bệnh án
   - 2.17 Cổng Quản lý — Quản lý Nhân sự & Lịch trực
   - 2.18 Cổng Quản lý — Sự kiện & Ưu đãi
   - 2.19 Cổng Quản lý — CMS Trang Quảng cáo
   - 2.20 Giao diện In ấn A4 (Phiếu khám, Hóa đơn, Chốt ca)
   - 2.21 Trợ lý AI Copilot (Chatbot)

---

## 1. TỔNG QUAN

### 1.1 Mục đích
Tài liệu này giúp hiểu rõ hơn về giao diện của hệ thống **Phòng khám Thú y ANIMORA**, mô tả chi tiết các thành phần giao diện, hành động tương tác và chức năng tương ứng theo 4 vai trò người dùng (Khách hàng, Lễ tân, Bác sĩ, Quản lý) cùng các trang công khai và trợ lý AI.

Với tài liệu này, nhóm phát triển và người kiểm thử có thể nắm rõ cấu trúc, luồng thao tác và thành phần giao diện để vận hành, bảo trì và mở rộng hệ thống một cách nhất quán.

### 1.2 Tài liệu liên quan
- Mã nguồn ứng dụng ANIMORA (`src/app`, `src/components`)
- Lược đồ cơ sở dữ liệu Prisma (`prisma/schema.prisma`)
- Tài liệu cấu hình môi trường & triển khai (`.env.example`)

---

## 2. GIAO DIỆN CHI TIẾT

### 2.1 Trang chủ (Landing Page)

#### 2.1.1 Bản mẫu
`[Chèn hình ảnh: Hình 1. Giao diện Trang chủ ANIMORA]`

#### 2.1.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Logo “ANIMORA” & Thanh điều hướng (`StickyHeader`) | Header / Link | Click | Điều hướng nhanh tới các mục: Khuyến mãi, Dịch vụ, Cửa hàng, Đội ngũ bác sĩ, Liên hệ |
| 2 | Nút “Đặt lịch ngay” | Button | Click | Chuyển đến trang đặt lịch khám `/dat-lich` |
| 3 | Nút “Tra cứu lịch hẹn” | Button | Click | Chuyển đến trang tra cứu `/tra-cuu` |
| 4 | Nút “Đăng nhập” / Tên tài khoản | Button | Click | Nếu chưa đăng nhập -> chuyển đến `/dang-nhap`; nếu đã đăng nhập -> chuyển đến cổng theo vai trò |
| 5 | Khu vực Hero (`HeroSection`) | Banner / 3D Scene | Xem | Hiển thị tiêu đề phòng khám, giờ mở cửa, số lượng bác sĩ/dịch vụ và mô hình 3D tương tác |
| 6 | Khu vực Sự kiện & Khuyến mãi (`PromotionsSection`) | Card / Carousel | Click | Hiển thị các chương trình ưu đãi đang hiệu lực và thời gian đếm ngược |
| 7 | Khu vực Dịch vụ (`ServicesSection`) | Card List | Click | Hiển thị danh sách dịch vụ khám, tiêm phòng, spa và nút đặt lịch kèm dịch vụ tương ứng |
| 8 | Khu vực Cửa hàng nổi bật (`ShopGallerySection`) | Card Grid | Click | Hiển thị sản phẩm nổi bật; khi click sẽ mở trang chi tiết `/san-pham/[slug]` |
| 9 | Khu vực Đội ngũ Bác sĩ (`DoctorsSection`) | Card Grid | Xem | Hiển thị ảnh, học hàm/chức danh, chuyên khoa, số năm kinh nghiệm và ca trực bác sĩ |
| 10 | Bản đồ & Chân trang (`MapFooterSection`) | Map / Link | Click | Nhúng bản đồ Google Maps và nút “Mở chỉ đường trên Google Maps” |

---

### 2.2 Xem chi tiết sản phẩm

#### 2.2.1 Bản mẫu
`[Chèn hình ảnh: Hình 2. Giao diện xem chi tiết sản phẩm]`

#### 2.2.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Nút “Quay lại Trang chủ” | Link | Click | Quay về trang chủ `/` |
| 2 | Hình ảnh sản phẩm (`ProductZoomViewer`) | Image | Hover / Click | Phóng to hình ảnh sản phẩm theo vị trí con trỏ để xem chi tiết |
| 3 | “Tên sản phẩm” & “Mã SKU” | Label | Không | Hiển thị tên, thương hiệu/nhóm và mã sản phẩm |
| 4 | “Giá bán” | Label | Không | Hiển thị giá bán niêm yết của sản phẩm (VNĐ) |
| 5 | “Tình trạng tồn kho” | Label | Không | Hiển thị số lượng tồn kho hiện có hoặc trạng thái còn hàng |
| 6 | “Mô tả sản phẩm” | Label | Không | Hiển thị thông tin chi tiết, công dụng và hướng dẫn sử dụng |
| 7 | Nút “Mở chỉ đường trên Google Maps” / “Đặt lịch tư vấn” | Button | Click | Dẫn tới Google Maps cửa hàng hoặc trang `/dat-lich` |

---

### 2.3 Đăng nhập

#### 2.3.1 Bản mẫu
`[Chèn hình ảnh: Hình 3. Giao diện đăng nhập]`

#### 2.3.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Nút “Quay về Trang chủ ANIMORA” | Link | Click | Quay lại trang chủ `/` |
| 2 | Tab “Đăng nhập” / “Đăng ký” | Tab Button | Click | Chuyển đổi qua lại giữa form Đăng nhập và form Đăng ký |
| 3 | “Địa chỉ Email” | EditText | Nhập | Nhập email tài khoản đã đăng ký |
| 4 | “Mật khẩu” | EditText | Nhập | Nhập mật khẩu đăng nhập |
| 5 | Nút “Đăng nhập” | Button | Click | Gửi yêu cầu tới `/api/auth/login`, xác thực và điều hướng tới cổng theo vai trò (`/tai-khoan`, `/le-tan`, `/bac-si`, `/quan-ly`) |
| 6 | Nút “Đăng nhập bằng Google” | Button | Click | Khởi tạo luồng Google OAuth qua Supabase (`/auth/callback`) hoặc chế độ nhập Gmail thử nghiệm cục bộ (`/api/auth/google`) |
| 7 | Liên kết “Đăng ký ngay” | Button | Click | Chuyển sang tab Đăng ký tài khoản mới |

---

### 2.4 Đăng ký tài khoản & Xác thực OTP

#### 2.4.1 Bản mẫu
`[Chèn hình ảnh: Hình 4. Giao diện đăng ký và xác thực OTP]`

#### 2.4.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | “Họ và tên” | EditText | Nhập | Nhập họ và tên đầy đủ của khách hàng |
| 2 | “Email” | EditText | Nhập | Nhập địa chỉ email dùng để nhận mã OTP và đăng nhập |
| 3 | Nút “Gửi mã OTP” | Button | Click | Gửi yêu cầu tới `/api/auth/send-otp` để gửi mã xác thực OTP về email |
| 4 | “Số điện thoại” | EditText | Nhập | Nhập số điện thoại liên hệ của khách hàng |
| 5 | “Mật khẩu” | EditText | Nhập | Nhập mật khẩu cho tài khoản mới |
| 6 | “Mã OTP (6 số)” | EditText | Nhập | Nhập mã OTP đã nhận được từ email |
| 7 | Nút “Xác nhận OTP & Hoàn tất Đăng ký” | Button | Click | Gửi dữ liệu tới `/api/auth/register`, tạo tài khoản `CUSTOMER` và chuyển vào `/tai-khoan` |
| 8 | Nút “Đăng nhập bằng Google” | Button | Click | Đăng ký / đăng nhập nhanh bằng tài khoản Google |

---

### 2.5 Đặt lịch khám trực tuyến

#### 2.5.1 Bản mẫu
`[Chèn hình ảnh: Hình 5. Giao diện đặt lịch khám trực tuyến]`

#### 2.5.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Nút “Khách đặt mới” / “Khách thành viên” | Tab / Toggle | Click | Chuyển chế độ đặt lịch: nhập thông tin mới hoặc chọn nhanh thú cưng từ tài khoản đã đăng nhập |
| 2 | “Họ và tên khách hàng” | EditText | Nhập | Nhập tên chủ nuôi |
| 3 | “Số điện thoại” | EditText | Nhập | Nhập SĐT để liên hệ và tra cứu lịch hẹn |
| 4 | “Email” | EditText | Nhập | Nhập email nhận thông báo mã đặt lịch |
| 5 | Danh sách Thú cưng & Dịch vụ | Form Group | Nhập / Chọn | Nhập tên bé, chọn loài (Chó/Mèo/Khác), giống và tích chọn một hoặc nhiều dịch vụ cho từng bé; hỗ trợ nút “+ Thêm thú cưng” |
| 6 | “Ngày khám” | Date Input | Chọn | Chọn ngày đặt lịch; hệ thống tự động tải khung giờ trống từ `/api/booking/availability` |
| 7 | “Bác sĩ phụ trách” | Select | Chọn | Chọn bác sĩ mong muốn hoặc “Tự động điều phối” |
| 8 | “Khung giờ khám” | Slot Buttons | Click | Chọn khung giờ còn trống (hiển thị trạng thái còn chỗ / đã đầy) |
| 9 | “Ghi chú triệu chứng” | Textarea | Nhập | Nhập mô tả tình trạng sức khỏe hoặc yêu cầu đặc biệt |
| 10 | Nút “Xác nhận Đặt lịch” | Button | Click | Gửi yêu cầu tới `/api/bookings` và hiển thị mã đặt lịch (`bookingCode`) sau khi tạo thành công |

---

### 2.6 Tra cứu & Hủy lịch hẹn

#### 2.6.1 Bản mẫu
`[Chèn hình ảnh: Hình 6. Giao diện tra cứu và hủy lịch hẹn]`

#### 2.6.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | “Mã đặt lịch” | EditText | Nhập | Nhập mã lịch hẹn (ví dụ: `ANM-...`) |
| 2 | “Số điện thoại” | EditText | Nhập | Nhập SĐT đã dùng khi đặt lịch để đối chiếu bảo mật |
| 3 | Nút “Tra cứu ngay” | Button | Click | Gọi `/api/bookings/lookup` để hiển thị chi tiết lịch hẹn, bác sĩ, dịch vụ và trạng thái |
| 4 | Thông tin kết quả lịch hẹn | Card / Label | Xem | Hiển thị mã lịch, ngày giờ, trạng thái (`PENDING`, `CONFIRMED`, `IN_EXAM`, `COMPLETED`, `CANCELLED`), danh sách bé & dịch vụ |
| 5 | Nút “Hủy lịch hẹn” | Button | Click | Gọi `/api/bookings/cancel` để hủy lịch hẹn (nếu lịch chưa vào khám/hoàn tất) |

---

### 2.7 Cổng Khách hàng (Thú cưng, Lịch hẹn, Lịch sử khám & Hồ sơ cá nhân)

#### 2.7.1 Bản mẫu
`[Chèn hình ảnh: Hình 7. Giao diện Cổng Khách hàng]`

#### 2.7.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Tab “Danh sách Thú cưng” | Tab Button | Click | Hiển thị danh sách thú cưng thuộc sở hữu của khách hàng |
| 2 | Nút “+ Thêm thú cưng” & Form thêm/sửa bé | Button / Modal | Click / Nhập | Nhập tên, loài, giống, giới tính, cân nặng, ngày sinh, tiền sử bệnh lý để lưu qua `/api/customer/pets` |
| 3 | Tab “Lịch hẹn của tôi” | Tab Button | Click | Hiển thị danh sách các lịch hẹn đã đặt, trạng thái và nút hủy/xem chi tiết |
| 4 | Tab “Lịch sử khám bệnh” | Tab Button | Click | Hiển thị bệnh án S.O.A.P, đơn thuốc, hóa đơn và nút xem chi tiết lịch sử khám |
| 5 | Tab “Hồ sơ cá nhân” | Tab Button | Click | Hiển thị và cho phép cập nhật họ tên, SĐT, địa chỉ, đổi mật khẩu qua `/api/customer/profile` |

---

### 2.8 Cổng Lễ tân — Điều phối khám & Tiếp nhận Walk-in

#### 2.8.1 Bản mẫu
`[Chèn hình ảnh: Hình 8. Giao diện Điều phối khám của Lễ tân]`

#### 2.8.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Thanh điều hướng Tab Lễ tân | Tab Bar | Click | Chuyển giữa 5 phân hệ: Điều phối (`DISPATCH`), Thu ngân (`POS`), Nhắc tái khám (`REMINDERS`), Chốt ca (`SHIFT`), Lịch trực (`SCHEDULE`) |
| 2 | Bộ lọc “Ngày làm việc” | Date Input | Chọn | Chọn ngày cần xem danh sách lịch hẹn và bác sĩ đang trực |
| 3 | Bảng trạng thái Bác sĩ trực | Card List | Xem | Hiển thị các bác sĩ và trạng thái trực tiếp (`Đang trống`, `Đang khám`, `Đang nghỉ`) |
| 4 | Nút “Tiếp nhận Walk-in” | Button | Click | Mở modal tiếp nhận khách vãng lai/cấp cứu (`isEmergency`) và gửi tới `/api/reception/walk-in` |
| 5 | Nút “Tạo đặt lịch hộ” | Button | Click | Mở modal đặt lịch hộ cho khách thành viên hoặc khách mới |
| 6 | Bảng danh sách lịch hẹn & Nút hành động | Table / Button | Click | Xác nhận đến khám, phân công bác sĩ (`/api/reception/dispatch`), dời lịch hoặc hủy lịch |

---

### 2.9 Cổng Lễ tân — Thu ngân POS & Bán lẻ

#### 2.9.1 Bản mẫu
`[Chèn hình ảnh: Hình 9. Giao diện Thu ngân POS & Bán lẻ]`

#### 2.9.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Danh sách “Hóa đơn chờ thanh toán” | List / Table | Click | Chọn hóa đơn được bác sĩ chuyển sang từ phòng khám để thu tiền |
| 2 | Khu vực “Bán lẻ tại quầy” | Form / Select | Click | Chọn sản phẩm từ kho, điều chỉnh số lượng và tạo hóa đơn bán lẻ qua `/api/pos/retail` |
| 3 | “Áp dụng mã khuyến mãi / Giảm giá” | Select / Input | Chọn | Chọn chương trình khuyến mãi đang áp dụng để tự động tính lại tổng tiền |
| 4 | “Phương thức thanh toán” | Radio / Button | Click | Chọn Tiền mặt (`CASH`) hoặc Chuyển khoản VietQR (`TRANSFER` — hiển thị mã QR thanh toán động) |
| 5 | Nút “Xác nhận Thanh toán” | Button | Click | Gọi `/api/pos/invoices/[id]/pay`, hoàn tất hóa đơn và trừ tồn kho |
| 6 | Nút “In hóa đơn A4” | Button | Click | Mở trang in hóa đơn `/in/hoa-don/[id]` |

---

### 2.10 Cổng Lễ tân — Nhắc lịch tái khám, Chốt ca & Lịch trực

#### 2.10.1 Bản mẫu
`[Chèn hình ảnh: Hình 10. Giao diện Nhắc lịch tái khám và Chốt ca]`

#### 2.10.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Danh sách “Khách hàng đến hạn tái khám” (`ReceptionRemindersTab`) | Table | Xem | Hiển thị tên khách, SĐT, tên thú cưng, ngày tái khám và nội dung dặn dò |
| 2 | Nút “Ghi nhận đã gọi” | Button | Click | Gọi `/api/reception/reminders/[id]/call` để lưu trạng thái đã liên hệ |
| 3 | Nút “Gửi Email nhắc lịch” | Button | Click | Gọi `/api/reception/reminders/[id]/email` để gửi email nhắc tái khám |
| 4 | Báo cáo “Chốt ca thu ngân” (`ReceptionShiftTab`) | Summary / Button | Click | Tổng hợp doanh thu Tiền mặt / VietQR trong ca và mở trang in `/in/chot-ca` |
| 5 | Tab “Lịch trực” (`SCHEDULE`) | Schedule Grid | Xem | Xem lịch phân ca sáng/chiều của các bác sĩ và nhân sự trong tuần |

---

### 2.11 Cổng Bác sĩ — Hàng chờ khám & Trạng thái trực

#### 2.11.1 Bản mẫu
`[Chèn hình ảnh: Hình 11. Giao diện Hàng chờ khám của Bác sĩ]`

#### 2.11.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Nút chuyển trạng thái (“Đang trống”, “Đang khám”, “Đang nghỉ”) | Button Group | Click | Gọi `/api/doctor/status` cập nhật trạng thái trực thời gian thực cho Lễ tân thấy |
| 2 | Tab điều hướng (“Hàng chờ khám”, “Khám bệnh S.O.A.P”, “Hồ sơ ca khám”) | Tab Bar | Click | Chuyển đổi giữa hàng chờ, màn hình khám bệnh và danh sách hồ sơ |
| 3 | Danh sách bệnh nhân trong hàng chờ | Card List | Xem | Hiển thị mã lịch, tên chủ, tên thú cưng, loài, dịch vụ đăng ký và cảnh báo cấp cứu (nếu có) |
| 4 | Nút “Bắt đầu khám” | Button | Click | Gọi `/api/doctor/start-exam`, tạo/mở hồ sơ bệnh án và chuyển sang tab S.O.A.P |

---

### 2.12 Cổng Bác sĩ — Khám bệnh S.O.A.P, Kê đơn & Hồ sơ ca khám

#### 2.12.1 Bản mẫu
`[Chèn hình ảnh: Hình 12. Giao diện Khám bệnh S.O.A.P và Kê đơn]`

#### 2.12.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Chỉ số sinh tồn & Thông tin ca khám | EditText | Nhập | Nhập cân nặng, nhiệt độ, nhịp tim và xem thông tin thú cưng |
| 2 | Nhóm trường “Bệnh án S.O.A.P” (Subjective, Objective, Assessment, Plan) | Textarea | Nhập | Ghi nhận triệu chứng chủ quan, khám lâm sàng, chẩn đoán và phác đồ điều trị |
| 3 | Khu vực “Kê đơn thuốc & Vật tư / Dịch vụ” | Select / Input | Chọn / Nhập | Chọn thuốc từ kho, nhập liều dùng, số lượng và thêm dịch vụ phát sinh |
| 4 | “Ngày hẹn tái khám” & “Ghi chú tái khám” | Date / Textarea | Nhập | Thiết lập lịch nhắc tái khám tự động cho Lễ tân |
| 5 | Nút “Lưu tạm” / “Chuyển sang Thu ngân (POS)” | Button | Click | Lưu bệnh án (`/api/medical-records/[id]`) và đẩy hóa đơn sang POS (`/api/medical-records/[id]/send-to-pos`) |
| 6 | Nút “In phiếu khám A4” | Button | Click | Mở trang in phiếu khám `/in/phieu-kham/[id]` |
| 7 | Bộ lọc & Phụ lục hồ sơ (`Tất cả`, `Đã khóa cứng`, `Chờ thanh toán`, `Đang khám`, `Khách vãng lai`) | Filter / Modal | Click | Lọc hồ sơ ca khám và thêm phụ lục (`addendum`) cho hồ sơ đã khóa |

---

### 2.13 Cổng Quản lý — Báo cáo Doanh thu & Chốt ca

#### 2.13.1 Bản mẫu
`[Chèn hình ảnh: Hình 13. Giao diện Báo cáo Doanh thu & Chốt ca]`

#### 2.13.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Thẻ chỉ số tổng quan (KPI Cards) | Label | Xem | Hiển thị Tổng doanh thu, Doanh thu Tiền mặt / VietQR, Số hóa đơn, Số lượt khám |
| 2 | Bộ lọc thời gian | Select / Date | Chọn | Lọc dữ liệu báo cáo theo ngày/tuần/tháng từ `/api/reports/revenue` |
| 3 | Biểu đồ doanh thu (`Recharts`) | Chart | Hover | Trực quan hóa doanh thu theo ngày và tỷ trọng dịch vụ / sản phẩm |
| 4 | Bảng tổng hợp chốt ca & Nút “In báo cáo chốt ca” | Table / Button | Click | Xem chi tiết giao dịch trong ca và mở `/in/chot-ca` |

---

### 2.14 Cổng Quản lý — Kho thông minh

#### 2.14.1 Bản mẫu
`[Chèn hình ảnh: Hình 14. Giao diện Quản lý Kho thông minh]`

#### 2.14.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Thanh tìm kiếm & Bộ lọc nhóm hàng (`MEDICINE`, `SHOP`, `SHARED`) | Input / Select | Nhập / Chọn | Lọc thuốc, sản phẩm cửa hàng hoặc vật tư dùng chung |
| 2 | Cảnh báo tồn kho thấp & Sắp hết hạn | Badge / Alert | Xem | Đánh dấu các lô hàng dưới ngưỡng tối thiểu hoặc cận hạn sử dụng |
| 3 | Nút “+ Thêm sản phẩm / Thuốc” | Button | Click | Mở form tạo mới mặt hàng qua `/api/inventory/products` |
| 4 | Nút “Nhập kho” (`Import`) | Button | Click | Nhập lô hàng mới kèm số lô, hạn sử dụng, giá nhập qua `/api/inventory/import` |
| 5 | Nút “Xuất nội bộ” (`Internal Use`) & “Xuất hủy” (`Disposal`) | Button | Click | Ghi nhận xuất dùng nội bộ hoặc tiêu hủy hàng hết hạn/hỏng |

---

### 2.15 Cổng Quản lý — Hóa đơn & Audit Log

#### 2.15.1 Bản mẫu
`[Chèn hình ảnh: Hình 15. Giao diện Hóa đơn & Audit Log]`

#### 2.15.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Thanh tìm kiếm & Bộ lọc trạng thái hóa đơn | Input / Select | Nhập / Chọn | Tìm theo mã hóa đơn, tên khách hàng hoặc trạng thái (`PENDING`, `PAID`, `CANCELLED`) |
| 2 | Bảng danh sách hóa đơn | Table | Xem | Hiển thị mã hóa đơn, khách hàng, tổng tiền, phương thức thanh toán, người thu |
| 3 | Nút “In hóa đơn” | Button | Click | Mở trang in hóa đơn `/in/hoa-don/[id]` |
| 4 | Nút “Hủy hóa đơn” | Button | Click | Hủy hóa đơn và ghi lại lý do vào Audit Log (`/api/manager/invoices/[id]/cancel`) |
| 5 | Bảng Audit Log | Table | Xem | Theo dõi lịch sử thao tác nhạy cảm (hủy hóa đơn, chỉnh sửa dữ liệu) |

---

### 2.16 Cổng Quản lý — Toàn bộ Hồ sơ bệnh án

#### 2.16.1 Bản mẫu
`[Chèn hình ảnh: Hình 16. Giao diện Toàn bộ Hồ sơ bệnh án]`

#### 2.16.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Thanh tìm kiếm hồ sơ / thú cưng | EditText | Nhập | Tìm theo mã hồ sơ, tên khách hàng, SĐT hoặc tên thú cưng |
| 2 | Bảng danh sách hồ sơ bệnh án | Table | Click | Xem chi tiết S.O.A.P, bác sĩ phụ trách, trạng thái khóa hồ sơ |
| 3 | Nút “In phiếu khám A4” | Button | Click | Mở trang in phiếu khám `/in/phieu-kham/[id]` |

---

### 2.17 Cổng Quản lý — Quản lý Nhân sự & Lịch trực

#### 2.17.1 Bản mẫu
`[Chèn hình ảnh: Hình 17. Giao diện Quản lý Nhân sự & Lịch trực]`

#### 2.17.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Nút “+ Thêm nhân sự” | Button | Click | Tạo tài khoản Bác sĩ / Lễ tân / Quản lý mới qua `/api/manager/staff` |
| 2 | Bảng danh sách nhân sự & Nút “Chỉnh sửa” / “Ngừng hoạt động” | Table / Button | Click | Cập nhật thông tin chuyên môn hoặc xóa mềm (`isActive = false`) nhân sự |
| 3 | Bảng “Phân công lịch trực tuần” | Schedule Grid | Click | Bật/tắt ca Sáng & ca Chiều từng ngày cho bác sĩ (`/api/schedules`) |
| 4 | Danh sách “Đơn xin nghỉ phép” & Nút “Duyệt” / “Từ chối” | Table / Button | Click | Xử lý đơn nghỉ phép của nhân sự qua `/api/leaves/[id]/resolve` |

---

### 2.18 Cổng Quản lý — Sự kiện & Ưu đãi

#### 2.18.1 Bản mẫu
`[Chèn hình ảnh: Hình 18. Giao diện Quản lý Sự kiện & Ưu đãi]`

#### 2.18.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Nút “+ Tạo chương trình ưu đãi” | Button | Click | Mở form nhập tên, mã code, %/số tiền giảm, ngày bắt đầu–kết thúc |
| 2 | Tùy chọn “Hiển thị trên Trang chủ” & “Kích hoạt” | Checkbox / Toggle | Click | Bật/tắt hiển thị banner khuyến mãi ngoài Landing Page |
| 3 | Bảng danh sách ưu đãi & Nút “Sửa” / “Xóa” | Table / Button | Click | Quản lý các chiến dịch khuyến mãi qua `/api/manager/promotions` |

---

### 2.19 Cổng Quản lý — CMS Trang Quảng cáo

#### 2.19.1 Bản mẫu
`[Chèn hình ảnh: Hình 19. Giao diện CMS Trang Quảng cáo]`

#### 2.19.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Form “Thông tin Phòng khám” | EditText | Nhập | Chỉnh sửa tên phòng khám, tiêu đề Hero, mô tả, địa chỉ, SĐT, email, giờ mở/đóng cửa |
| 2 | Form “Link Google Maps” | EditText | Nhập | Nhập Link chỉ đường Google Maps và Link nhúng bản đồ (`iframe`) |
| 3 | Form “Cấu hình VietQR” | EditText | Nhập | Nhập mã ngân hàng, số tài khoản và tên chủ tài khoản nhận chuyển khoản POS |
| 4 | Nút “Lưu cấu hình” | Button | Click | Lưu qua `/api/manager/cms/settings` và đồng bộ tức thì ra Trang chủ |
| 5 | Khu vực “Quản lý Dịch vụ hiển thị” | Table / Modal | Click | Thêm, sửa, sắp xếp thứ tự hoặc ẩn/hiện các dịch vụ trên Landing Page |

---

### 2.20 Giao diện In ấn A4 (Phiếu khám, Hóa đơn, Chốt ca)

#### 2.20.1 Bản mẫu
`[Chèn hình ảnh: Hình 20. Giao diện In ấn A4 (Phiếu khám / Hóa đơn / Chốt ca)]`

#### 2.20.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Thanh công cụ `PrintTriggerBar` | Toolbar | Click | Chứa nút “In ngay (`window.print()`)” và nút “Quay lại” (tự ẩn khi xuất bản in) |
| 2 | Khổ giấy A4 Phiếu khám (`/in/phieu-kham/[id]`) | Print Layout | Xem / In | Hiển thị thông tin phòng khám, chủ nuôi, thú cưng, bệnh án S.O.A.P, đơn thuốc và chữ ký bác sĩ |
| 3 | Khổ giấy A4 Hóa đơn (`/in/hoa-don/[id]`) | Print Layout | Xem / In | Hiển thị danh mục dịch vụ/thuốc/sản phẩm, giảm giá, tổng thanh toán và phương thức thanh toán |
| 4 | Khổ giấy A4 Chốt ca (`/in/chot-ca`) | Print Layout | Xem / In | Hiển thị bảng tổng hợp doanh thu theo ca làm việc |

---

### 2.21 Trợ lý AI Copilot (Chatbot)

#### 2.21.1 Bản mẫu
`[Chèn hình ảnh: Hình 21. Giao diện Trợ lý AI Copilot]`

#### 2.21.2 Đặc điểm chi tiết

| ID | Form | Type | Action | Target |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Nút nổi “Mở Trợ lý AI” (góc dưới phải) | Button | Click | Mở hoặc thu gọn cửa sổ trò chuyện `AnimoraChatWidget` |
| 2 | Nút “Thu gọn / Đóng” trên thanh tiêu đề | Button | Click | Đóng cửa sổ chat |
| 3 | Khung hiển thị hội thoại & Thẻ gợi ý (`prefillCard`) | Chat Area / Button | Click | Hiển thị câu trả lời từ Gemini AI (`/api/agent/chat`) kèm nút điều hướng nhanh hoặc điền sẵn form đặt lịch |
| 4 | Ô nhập “Nhập họ tên, SĐT, tên bé hoặc dịch vụ...” | EditText | Nhập | Nhập câu hỏi tư vấn chăm sóc thú cưng, tra cứu dịch vụ hoặc yêu cầu đặt lịch |
| 5 | Nút “Gửi” | Button | Click | Gửi tin nhắn tới AI Copilot để xử lý và phản hồi |
