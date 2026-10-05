# Hướng Dẫn Mẫu Email OTP Xác Thực Mật Khẩu (Mebieco Design System)

Tài liệu này hướng dẫn chi tiết về cấu trúc, thiết kế và cách thức tích hợp mẫu email OTP xác thực mật khẩu cho hệ thống **Mebieco**, sử dụng dịch vụ gửi thư **Resend** (thông qua SMTP hoặc API) ở phía backend.

---

## 1. Ngôn Ngữ Thiết Kế (Design System)

Template email được xây dựng tuân thủ chặt chẽ định hướng **Premium Soft Structuralism** (`docs/DESIGN.md`):

| Thuộc tính | Giá trị Token | Mô tả ứng dụng trong Email |
| :--- | :--- | :--- |
| **Surface Base** | `#F8F9FA` | Nền ngoài cùng của toàn bộ email, tạo độ tương phản dịu mắt với thẻ nội dung. |
| **Surface Panel** | `#FFFFFF` | Thẻ panel chứa nội dung chính với góc bo lớn (`border-radius: 24px`). |
| **Surface Input** | `#FAFAFA` | Khối chứa mã OTP khoét lõm, viền mờ `#E5E7EB` tạo cảm giác tactile depth. |
| **Brand Blue** | `#006AFF` | Màu chủ đạo cho số OTP, icon bảo mật, đường line nhấn mạnh và liên kết hỗ trợ. |
| **Brand Gradient**| `#FD6900` → `#FF647E` → `#006AFF` | Gradient nhận diện thương hiệu độc quyền trên icon monogram Mebieco. |
| **Text Main** | `#111111` | Tiêu đề chính, số OTP, độ tương phản cao, dễ đọc. |
| **Text Muted** | `#737373` | Phụ đề, ghi chú nhãn và thông tin bản quyền chân trang. |
| **Shadow** | `0 20px 45px -10px rgba(0,0,0,0.08)` | Bóng tỏa rộng nhiều tầng êm dịu, giúp thẻ nổi bật trên nền xám nhẹ. |

---

## 2. Danh Sách Tệp Triển Khai

1. **File Template Tĩnh (Static Template)**:
   - [password-reset-otp.html](file:///d:/Source_Mebieco/Logging_Page/public/email-templates/password-reset-otp.html): Chứa các placeholder sẵn sàng để thay thế:
     - `{{OTP_CODE}}`: Toàn bộ mã OTP (dùng cho hidden preheader text).
     - `{{OTP_DIGIT_1}}` đến `{{OTP_DIGIT_4}}`: 4 ô chữ số riêng biệt hiển thị ở giao diện chính.
     - `{{EXPIRES_IN_MINUTES}}`: Thời gian hết hạn của OTP (mặc định: `5`).
2. **File Xem Trước Trực Quan (Preview HTML)**:
   - [preview.html](file:///d:/Source_Mebieco/Logging_Page/public/email-templates/preview.html): Chứa dữ liệu mẫu giả định `0190` (thời gian hiệu lực 5 phút) để lập trình viên hoặc tester có thể click mở trực tiếp bằng trình duyệt.
3. **Mã Nguồn C# Backend**:
   - [PasswordResetEmailTemplate.cs](file:///d:/Source_Mebieco/backend-api/Core/Mebieco.Application/Features/Auth/Commands/ForgotPassword/PasswordResetEmailTemplate.cs): Lớp helper cung cấp phương thức `Build(string otpCode, int expiresInMinutes = 5, string? recipientEmail = null)`.
   - [RequestPasswordResetCommandHandler.cs](file:///d:/Source_Mebieco/backend-api/Core/Mebieco.Application/Features/Auth/Commands/ForgotPassword/RequestPasswordResetCommandHandler.cs): Đã được liên kết trực tiếp vào luồng gửi OTP qua `IEmailSender`.

---

## 3. Khả Năng Tương Thích Email Client (Gmail, Outlook, Apple Mail)

Email HTML có những đặc thù rất nghiêm ngặt so với web thông thường:
- **Gmail** thường loại bỏ các thẻ `<style>` ngoài hoặc mã nhúng JavaScript, và lọc bỏ thẻ `<svg>` nội dòng.
- **Giải pháp áp dụng**:
  - Toàn bộ layout được xây dựng bằng cấu trúc lồng nhau của thẻ `<table>`, `<tr>`, `<td>`.
  - 100% thuộc tính CSS quan trọng đều được viết theo dạng **Inline Style** (`style="..."`).
  - Icon thương hiệu và glyph logo được dựng bằng thuần CSS Table & Gradient styling kết hợp chữ cái cách điệu, đảm bảo hiển thị hoàn hảo ngay cả khi người nhận tắt tính năng "Tự động tải hình ảnh bên ngoài" trên email.
  - Bổ sung **Hidden Preheader Text** (`display: none; max-height: 0px...`) giúp hiển thị nội dung tóm tắt chuyên nghiệp ngay trên danh sách hộp thư đến trước khi người dùng click mở thư.
  - Hỗ trợ Responsive mượt mà trên màn hình di động (tự động co giãn theo chiều rộng màn hình, padding hợp lý cho ngón tay chạm).

---

## 4. Cách Sử Dụng Trong Backend C#

```csharp
using Mebieco.Application.Features.Auth.Commands.ForgotPassword;

// Tạo nội dung HTML
var htmlBody = PasswordResetEmailTemplate.Build(
    otpCode: "0190",
    expiresInMinutes: 5,
    recipientEmail: "user@example.com");

// Gửi email qua IEmailSender (Sử dụng cấu hình SMTP Resend)
await _emailSender.SendAsync(
    recipient: "user@example.com",
    subject: "Mã OTP đặt lại mật khẩu - Mebieco",
    htmlBody: htmlBody,
    cancellationToken: cancellationToken);
```
