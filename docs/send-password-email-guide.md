# Hướng Dẫn Mẫu Email Gửi Thông Tin Tài Khoản & Mật Khẩu (Mebieco Design System)

Tài liệu này hướng dẫn chi tiết về cấu trúc, thiết kế và cách thức tích hợp mẫu email gửi thông tin tài khoản và mật khẩu khởi tạo cho hệ thống **Mebieco**, kế thừa chuẩn nhận diện thương hiệu **Premium Soft Structuralism** (`docs/DESIGN.md`) từ mẫu email xác thực OTP ([PasswordResetEmailTemplate.cs](file:///d:/Source_Mebieco/backend-api/Core/Mebieco.Application/Features/Auth/Commands/ForgotPassword/RequestPasswordReset/PasswordResetEmailTemplate.cs)).

---

## 1. Ngôn Ngữ Thiết Kế (Design System)

Template email được xây dựng tuân thủ chặt chẽ định hướng **Premium Soft Structuralism**:

| Thuộc tính | Giá trị Token | Mô tả ứng dụng trong Email |
| :--- | :--- | :--- |
| **Surface Base** | `#F8F9FA` | Nền ngoài cùng của toàn bộ email, tạo độ tương phản dịu mắt với thẻ nội dung. |
| **Surface Panel** | `#FFFFFF` | Thẻ panel chứa nội dung chính với bo góc mượt mà (`border-radius: 28px`), kích thước gọn gàng `max-width: 420px`. |
| **Surface Input** | `#FAFAFA` | Bảng khối chứa thông tin tài khoản, viền mờ `rgba(0,0,0,0.06)` tạo cảm giác tactile depth. |
| **Brand Blue** | `#006AFF` | Màu chủ đạo cho vai trò, mật khẩu tạm, chữ nhấn và thương hiệu. |
| **Brand Logo** | `https://res.cloudinary.com/...` | Logo Mebieco định dạng PNG nền trong suốt lưu trữ trên CDN HTTPS công khai (`width="138" height="46"`), đảm bảo hiển thị 100% trên mọi ứng dụng email (tránh lỗi Gmail/Outlook chặn SVG). |
| **Text Main** | `#111111` | Tiêu đề chính, nhãn dữ liệu quan trọng, độ tương phản cao, dễ đọc. |
| **Text Muted** | `#737373` | Phụ đề, nhãn thuộc tính (Họ và tên, SĐT, Email...) và ghi chú. |
| **Notice Box** | `#FFFDF7` / `#F59E0B` | Khung lưu ý bo tròn mềm mại (`12px`) với viền hổ phách nhạt, làm nổi bật 2 quy tắc an toàn. |
| **Store Badges** | Google Play & App Store | Huy hiệu chính thức tải ứng dụng Mebieco trên Android và iOS. |
| **Shadow** | `0 20px 40px -15px rgba(0,0,0,0.07)` | Bóng tỏa rộng nhiều tầng êm dịu, giúp thẻ nổi bật trên nền xám nhẹ. |

---

## 2. Danh Sách Tệp Triển Khai

1. **Mã Nguồn C# Backend**:
   - [SendPasswordEmailTemplate.cs](file:///d:/Source_Mebieco/backend-api/Core/Mebieco.Application/Features/Auth/Commands/UserManagement/SendPasswordEmailTemplate.cs): Lớp helper cung cấp phương thức `Build(...)` với các tham số:
     - `fullName`: Họ và tên người dùng.
     - `phoneNumber`: Số điện thoại đăng nhập.
     - `email`: Địa chỉ email người nhận.
     - `roleName`: Tên vai trò được phân quyền.
     - `farmNames`: Danh sách các trại nuôi được chỉ định (Pill Badges).
     - `temporaryPassword`: Mật khẩu tạm thời dùng 1 lần.
     - `loginUrl`: Đường dẫn trang đăng nhập (tùy chọn).
     - `existingAccount`: Cờ chỉ định cấp lại mật khẩu cho tài khoản đã có sẵn (`false` mặc định).
     - Hằng số liên kết Store:
       - `GooglePlayUrl`: `https://play.google.com/store/apps/details?id=com.mebisoft.mebieco`
       - `AppStoreUrl`: `https://apps.apple.com/vn/app/mebieco/id6757392489`
2. **File Template Tĩnh (Static HTML Template)**:
   - [send-password.html](file:///d:/Source_Mebieco/Logging_Page/public/email-templates/send-password.html): Chứa các placeholder sẵn sàng để thay thế:
     - `{{FULL_NAME}}`
     - `{{PHONE_NUMBER}}`
     - `{{EMAIL}}`
     - `{{ROLE_NAME}}`
     - `{{FARM_BADGES}}`
     - `{{TEMP_PASSWORD}}`
3. **File Xem Trước Trực Quan (Preview HTML)**:
   - [preview-send-password.html](file:///d:/Source_Mebieco/Logging_Page/public/email-templates/preview-send-password.html): Chứa dữ liệu mẫu giả định (Nguyễn Văn A, 0909xxxxxx, example@gmail.com, Kỹ thuật viên Trại, Trại Bạc Liêu - Khu A, Abc@12345) cùng huy hiệu Google Play và App Store để lập trình viên hoặc tester có thể click mở trực tiếp bằng trình duyệt.

---

## 3. Cách Sử Dụng Trong Backend C#

```csharp
using Mebieco.Application.Features.Auth.Commands.UserManagement;

// 1. Tạo nội dung HTML email
var htmlBody = SendPasswordEmailTemplate.Build(
    fullName: newUser.FullName,
    phoneNumber: newUser.PhoneNumber,
    email: newUser.Email,
    roleName: targetRole.Name,
    farmNames: zones.Select(z => z.Name),
    temporaryPassword: temporaryPassword);

// 2. Gửi email qua IEmailSender
await _emailSender.SendAsync(
    recipient: newUser.Email,
    subject: SendPasswordEmailTemplate.DefaultSubject, // "[Mebieco] Thông tin tài khoản của bạn"
    htmlBody: htmlBody,
    cancellationToken: cancellationToken);
```

---

## 4. Khả Năng Tương Thích Email Client (Gmail, Outlook, Apple Mail)

- 100% Inline CSS, bố cục `<table>` lồng nhau với cell padding chuẩn xác trên mọi phiên bản Outlook desktop.
- Logo PNG trong suốt được lưu trữ trên CDN Cloudinary HTTPS công khai với kích thước rõ ràng (`width="138" height="46"`), khắc phục hoàn toàn tình trạng thẻ SVG bị các ứng dụng email (Gmail app, Outlook, Yahoo) tự động gỡ bỏ do chính sách bảo mật.
- Hai huy hiệu store tương thích tỷ lệ trên cả Desktop và Mobile.
- Tự động mã hóa ký tự đặc biệt qua `WebUtility.HtmlEncode(...)` bảo đảm an toàn XSS.
- Bổ sung **Hidden Preheader Text** giúp tóm tắt thư chuyên nghiệp ngay trong Inbox.
