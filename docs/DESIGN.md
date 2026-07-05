# Mebieco Premium Soft Structuralism (Design System)

Tài liệu này định nghĩa ngôn ngữ thiết kế "Premium Soft Structuralism" cho dự án Mebieco Logging Page, tập trung vào **độ nổi khối (volume/depth)**, **bóng đổ vật lý (tactile shadow)**, và **sự mượt mà (smoothness)**.

Tất cả các token này đã được cấu hình trực tiếp vào Tailwind (`index.css` sử dụng `@theme`).

## 1. Hệ thống Màu nền (Surface Tokens)

Để tạo ra chiều sâu không gian, chúng ta không dùng một màu trắng duy nhất.
- `bg-surface-base` (`#F8F9FA`): Nền thấp nhất của toàn bộ ứng dụng (Background). Màu xám siêu nhạt này giúp các thành phần màu trắng có thể nổi bật lên.
- `bg-surface-panel` (`#FFFFFF`): Dùng cho các thẻ (Card), Panel, Modal nổi trên nền.
- `bg-surface-input` (`#FAFAFA`): Dùng cho các ô nhập liệu, tạo cảm giác hơi "lõm" xuống so với Panel trắng.

## 2. Hệ thống Nổi khối & Bóng đổ (Volume & Depth)

Không dùng các class `shadow-sm`, `shadow-lg` mặc định của Tailwind vì chúng quá phẳng và thiếu sức sống. Thay vào đó, sử dụng các custom tokens sau:

### Panel Shadow (Bóng của Thẻ)
- **Token:** `shadow-volume-panel`
- **Sử dụng:** Cho các Container chính (như Form đăng nhập, Dashboard Card).
- **Hiệu ứng:** Tạo ra một lớp bóng khổng lồ tỏa rộng nhưng rất mờ ảo, giúp thẻ giống như đang nổi bồng bềnh cách mặt nền 20-30px. Kết hợp luôn với `ring-1 ring-black/[0.04]` để viền thẻ sắc nét.

### Input Shadow (Độ sâu của Ô nhập liệu)
- **Token:** `shadow-input-inner` (kết hợp `ring-1 ring-black/5`)
- **Sử dụng:** Cho mọi thẻ `<input>`.
- **Hiệu ứng:** Tạo ra một bóng đổ vào trong (inset) rất nhỏ trên đỉnh ô nhập liệu, mang lại cảm giác ô input được khoét lõm sâu xuống lớp bề mặt.

### Tactile Button (Nút bấm Vật lý 3D)
- **Token:** `shadow-volume-btn`
- **Hover:** `shadow-volume-btn-hover`
- **Active:** `shadow-volume-btn-active`
- **Sử dụng:** Dành riêng cho Primary CTA Buttons (ví dụ: Nút *Sign In* màu Xanh).
- **Hiệu ứng:** Đây là đỉnh cao của Soft Structuralism. Nút bấm không phẳng mà có một viền sáng (highlight) bên trong viền trên cùng (nhờ `inset rgba(255,255,255,0.3)`), kết hợp với bóng đổ cùng màu (ví dụ bóng màu xanh tỏa ra bên dưới). Khi nhấn (`active`), bóng thu nhỏ lại tạo cảm giác nút bị lún xuống thật sự.

## 3. Hệ thống Chuyển động (Motion)
- **Token:** `ease-spring` (cubic-bezier 0.32, 0.72, 0, 1).
- **Quy tắc:** Tất cả hover state, focus state đều phải dùng `transition-all duration-300 ease-out` (hoặc `ease-spring`).
- Không sử dụng chuyển động giật cục. Khi thành phần xuất hiện lần đầu (on load), bắt buộc dùng GSAP để tạo hiệu ứng Blur Reveal (`filter: blur` giảm về 0 kết hợp Fade up).

## 4. Biên độ Cong (Border Radius)
- Các khối lớn (Panel): `rounded-[2rem]` (Cực lớn, siêu mượt).
- Các khối nhỏ (Input, Button): `rounded-xl` (12px - Gọn gàng nhưng không sắc nhọn).
- Tối kỵ dùng góc vuông `rounded-none`.
