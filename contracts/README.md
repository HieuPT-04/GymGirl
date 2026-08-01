# Women Gym domain contracts

Contract dùng chung này bám theo enum và response model của Spring Boot Backend.
Không dùng tên trạng thái riêng của giao diện làm dữ liệu trao đổi API.

## Quy tắc nghiệp vụ cốt lõi

- Khách và PT dùng `ACTIVE | INACTIVE`.
- Mã gói API là `GROUP_1_TO_5`, `SMALL_GROUP_1_TO_2`, `PERSONAL_1_TO_1`.
- Mỗi booking luôn tham chiếu đúng `customerPackageId`.
- Tiến độ lấy từ session ledger/booking `COMPLETED` của đúng gói.
- Một gói chỉ được kích hoạt sau khi có phiếu thu `PAID` đủ toàn bộ giá gói.
- Full-time mặc định khả dụng trong giờ mở cửa; không tạo availability theo từng giờ.
- Part-time tự khai báo availability trong thời hạn mở đăng ký.
- Cả hai loại PT đều bị loại khỏi điều phối khi inactive, nghỉ, trùng lớp hoặc quá tải.
- Lớp chỉ được chốt sau khi mọi booking đã có kết quả điểm danh.
- Đủ 12 buổi chuyển gói sang `AWAITING_ASSESSMENT`; chỉ sau khi duyệt đánh giá mới `COMPLETED`.
- Khách mua tiếp sẽ tạo `CustomerPackage` mới; không ghi đè lịch sử gói cũ.
- V1 không có waitlist/giữ chỗ 30 phút: còn chỗ thì đăng ký, hết chỗ thì báo đầy.

## Giờ vận hành

Giờ mở cửa lấy từ operation settings của chi nhánh. Dữ liệu demo hiện dùng
`05:00–22:00`, mỗi ca một giờ, ca cuối `21:00–22:00`.

## Sử dụng

- Import enum/type từ `@women-gym/contracts`.
- Import bộ kiểm tra snapshot từ `@women-gym/contracts/validate`.
- UI có thể đổi nhãn hiển thị, nhưng phải map rõ ràng sang contract trước khi gọi API.

## Kiểm tra kết nối tích hợp

Sau khi PostgreSQL và Backend đã chạy, dùng một lệnh để kiểm tra health, OTP
Admin và các API đọc cốt lõi mà Admin Web đang sử dụng:

```bash
npm run check:integration
```

Mặc định lệnh dùng:

- Backend `http://localhost:8080`
- Admin dev `0900000000`
- OTP dev `123456`

Có thể thay bằng biến môi trường:

```bash
WOMEN_GYM_API_URL=http://localhost:8080 \
WOMEN_GYM_ADMIN_PHONE=0900000000 \
WOMEN_GYM_DEV_OTP=123456 \
npm run check:integration
```

Script không tạo khách, gói, booking hay lớp. Nó chỉ tạo challenge/phiên OTP và
đọc dữ liệu để phát hiện sớm Backend chưa chạy, sai database, thiếu seed Admin,
sai quyền hoặc response không đúng contract.
