# Women Gym — checklist tích hợp Admin ↔ Backend ↔ Mobile

Checklist này chỉ được đánh dấu đạt khi Backend đang chạy và dữ liệu thật xuất
hiện ở cả PostgreSQL, Admin Web và Mobile. Build/typecheck không thay thế E2E.

## Trạng thái ghép mã hiện tại

Đã nối trong mã nguồn:

- Admin: OTP, chi nhánh, khách hàng, thu đủ và tạo gói, PT, ca làm, điều phối,
  công bố lịch, đánh giá cuối gói, báo cáo, drill-down và audit.
- Admin tải tuần tự toàn bộ page khách hàng từ Spring Data; danh sách không còn
  mất các khách nằm sau page mặc định đầu tiên.
- Mobile khách: OTP, hồ sơ/gói hiện tại, lịch khả dụng, tạo/đổi/hủy booking,
  thông báo, lịch sử và tiến trình theo đúng `customerPackageId`; kết quả cuối
  gói cũ vẫn xem được sau khi khách mua gói mới.
- Mobile PT: hồ sơ, lịch làm, yêu cầu đổi loại/nghỉ, lớp được phân, điểm danh,
  chốt lớp và nhập đánh giá cuối gói.
- Dữ liệu prototype đã được tách khỏi phiên đăng nhập Backend; lỗi API không còn
  được thay bằng dữ liệu mẫu hoặc thông báo thành công giả.
- Mobile không cho mở luồng đặt lịch khi chưa có gói `ACTIVE`, đã hoàn thành đủ
  buổi hoặc toàn bộ buổi còn lại đã được giữ chỗ.
- Mobile xác thực đúng role Backend (`USER` cho khách, `PT` cho huấn luyện
  viên) ở cả phiên OTP mới và phiên đã lưu; chọn sai vai trò không được đi tiếp.
- Lịch sắp tới, hoàn thành, hủy và vắng trên Mobile khách chỉ lấy booking có
  `customerPackageId` của gói hiện tại; booking chu kỳ cũ không bị cộng vào gói
  mới.
- Mobile chỉ hiện hủy/đổi lịch cho booking `REGISTERED` hoặc `ASSIGNED`, đúng
  trạng thái Backend cho phép; booking đã check-in không còn nút thao tác sai.
- Admin và Mobile dùng `totalSessions` của đúng gói để tính tiến độ, số buổi
  còn lại và khả năng đặt thêm; không còn tính toán tiến độ bằng hằng số UI.
- Admin và Mobile dùng `resendAvailableAt` do Backend trả về để đếm ngược và chỉ
  cho gửi lại OTP khi hết thời gian chờ.
- Admin tách tuần hiện tại khỏi tuần kế tiếp: màn điều phối dùng tuần đang mở
  nhận booking/xếp PT, còn màn Lịch và booking cho chuyển giữa hai tuần và mở
  lại lớp bằng đúng `scheduleWeekId` sở hữu lớp đó.
- Dashboard chỉ tính “booking hôm nay” theo ngày vận hành hiện tại; tìm kiếm
  toàn cục và dữ liệu fallback của báo cáo đọc cả hai tuần, khử trùng theo
  booking ID.
- Kết quả tìm kiếm booking mở đúng ngày, lớp và booking cụ thể; các chỉ số bảo
  lưu lấy từ trạng thái gói thay vì trạng thái hồ sơ khách.
- Nội dung Admin dùng `totalSessions` của gói cho mốc đánh giá và mua chu kỳ
  tiếp theo, không còn mô tả cố định “12 buổi” ở các luồng hỗ trợ nhiều loại gói.
- Mobile PT chỉ nạp availability thuộc đúng tuần mục tiêu. Ca cùng thứ ở tuần
  hiện tại không còn bị hiểu nhầm là ca đã lưu của tuần kế tiếp.
- Phiếu cuối gói trên Mobile PT giữ đúng vòng đời Backend: vừa nhập là
  `SUBMITTED`/chờ Admin duyệt, chỉ `APPROVED` mới hiển thị đã hoàn tất; phiếu bị
  trả lại có thể nhập lại từ số đo PT đã gửi trước đó.
- Mobile khóa nút xác nhận booking/hủy trong khi request đang chạy và dùng ngày
  thực tế của ca trong modal, tránh gửi trùng hoặc hiển thị ngày mẫu.
- Báo cáo Admin mặc định theo tháng vận hành hiện tại ở múi giờ Việt Nam; biểu
  đồ sáu tháng không còn cố định năm 2026 trong nhãn.

Chưa thể gọi là E2E hoàn chỉnh cho đến khi chạy các bước bên dưới trên cùng một
Backend/database. `BookingResponse` đã có `customerPackageId`, `classSessionId`,
`coachId` và `coachName`; Mobile khách đã dùng các trường này để hiện đúng PT
từng buổi. Phần này vẫn phải được chứng minh bằng bước publish lịch trong E2E.

## Kết quả kiểm tra mã nguồn gần nhất

- Admin Web: build thành công, 18/18 test đạt.
- Mobile: TypeScript typecheck và Expo Web export thành công.
- Shared contracts: TypeScript typecheck thành công.
- Đã đối chiếu tĩnh toàn bộ URL và HTTP method trong Admin/Mobile với Spring
  controllers: mọi endpoint FE đang gọi đều có endpoint Backend tương ứng.
- Backend: toàn bộ `cd apps/backend && ./mvnw test` đạt 94/94 test, gồm unit,
  contract,
  security, integration và E2E chạy với PostgreSQL 16/Flyway thật qua
  Testcontainers.
- Test xóa availability, luồng tạo khách → mua gói → booking → phân PT
  → điểm danh → chốt lớp → đánh giá cuối gói đều nằm trong bộ 94/94
  test xanh.
  môi trường Codex.

## Chuẩn bị

- Backend chạy tại URL được khai báo trong `VITE_API_URL` và
  `EXPO_PUBLIC_API_URL` (mặc định `http://localhost:8080` khi chạy web).
- Admin và Mobile trỏ cùng một Backend/database.
- Có một chi nhánh `ACTIVE`, operation settings `05:00–22:00`.
- V1 không có waitlist.

Chạy kiểm tra readiness trước khi bắt đầu E2E:

```bash
cd packages/contracts
npm run check:integration
```

Để chạy tuần tự toàn bộ test/build của Admin, Mobile, contracts,
toàn bộ Backend unit/integration/E2E và cuối cùng là API readiness:

```bash
cd packages/contracts
npm run verify:workspace
```

Lệnh dừng ngay tại bước lỗi đầu tiên và in bảng tổng kết, tránh hiểu nhầm các
bước chưa chạy là đã đạt. Docker được kiểm tra trước Backend
suite để báo lỗi gọn nếu Testcontainers chưa sẵn sàng.

Để kiểm tra cả hai vai trò Mobile trên đúng Backend/database, truyền thêm số
điện thoại khách và PT đã được tạo:

```bash
WOMEN_GYM_CUSTOMER_PHONE=0901234567 \
WOMEN_GYM_COACH_PHONE=0912345678 \
npm run check:integration
```

`check:integration` không ghi dữ liệu. Lệnh đăng nhập bằng OTP dev và kiểm tra
trên cùng Backend/database các chuỗi đọc mà giao diện thật sử dụng:

- Admin: chi nhánh/cấu hình, khách → gói, PT → lịch làm, tuần → lớp → booking
  → nhu cầu, đánh giá cuối gói, nghỉ/đổi ca, báo cáo/drill-down và audit.
- Mobile khách: hồ sơ, lịch tuần hiện tại/kế tiếp, booking và thông báo.
- Mobile PT: hồ sơ, lớp được phân, yêu cầu đổi ca và đánh giá cuối gói.

Nếu không truyền số khách/PT, phần Admin vẫn được kiểm tra đầy đủ và hai vai
trò Mobile được ghi rõ là đã bỏ qua, không bị hiểu nhầm là đã đạt.

Khi có hai biến này, script đăng nhập OTP và đọc hồ sơ, lịch, booking, thông
báo của khách; đồng thời đọc hồ sơ, lớp, yêu cầu thay đổi và hàng đợi đánh giá
của PT. Không truyền biến thì phần tương ứng được ghi rõ là bỏ qua, không được
tính nhầm là đã kiểm chứng.

Chỉ tiếp tục khi toàn bộ dòng đều có dấu `✓`. Script này không thay thế bảy
luồng E2E bên dưới; nó chỉ chứng minh Backend, OTP Admin, quyền, chi nhánh và
các API đọc cốt lõi đang cùng hoạt động.

## 1. Onboarding khách và thu đủ

1. Admin tạo khách bằng số điện thoại chưa tồn tại.
2. Nhập đủ số đo ban đầu: chiều cao, cân nặng, ngực, eo, mông.
3. Chọn gói và xác nhận thu đúng toàn bộ giá niêm yết.

Phải chứng minh:

- `user_accounts` có số điện thoại đã chuẩn hóa.
- `customers` liên kết đúng `user_account_id` và `branch_id`.
- `health_profiles` có dữ liệu sức khỏe ban đầu.
- `customer_packages` có trạng thái `ACTIVE`, tiến độ `0/12`.
- Payment có trạng thái `PAID` và số tiền bằng đúng giá gói.
- Nếu tạo gói/thanh toán thất bại, giao diện phải báo rõ khách đã được tạo hay
  chưa; không được hiển thị thành công giả.
- Tạo trên 20 khách hoặc giảm `size` khi kiểm thử: Admin vẫn tải đủ các page,
  tìm kiếm và mở đúng hồ sơ ngoài page đầu tiên.

## 2. OTP và hồ sơ Mobile

1. Mobile yêu cầu OTP bằng đúng số vừa tạo.
2. Nhập OTP trả về từ môi trường dev.
3. Mở hồ sơ và tiến trình.

Phải chứng minh:

- `/me` có role `USER`.
- Tên, số điện thoại, gói và số đo đúng với Admin/database.
- Không xuất hiện dữ liệu prototype của “Minh Anh” khi đã có session Backend.
- Nút gửi lại OTP đếm ngược theo đúng `resendAvailableAt`; nhấn sớm không tạo
  request mới, hết thời gian thì challenge mới được lưu và dùng để xác thực.

## 3. Booking tuần

1. Mở tuần ở trạng thái `CUSTOMER_BOOKING_OPEN`.
2. Khách chọn một ca từ `05:00` đến ca cuối `21:00–22:00`.
3. Khách đổi lịch một lần, sau đó hủy hoặc tạo lại để tiếp tục test.

Phải chứng minh:

- Booking luôn chứa đúng `customerPackageId`.
- Gói 1:5/1:2/1:1 map đúng capacity 5/2/1.
- `REGISTERED` chưa có `classSessionId`.
- Mobile, Admin và database hiển thị cùng trạng thái.

## 4. Availability và điều phối PT

1. Full-time không tạo availability theo từng giờ nhưng vẫn xuất hiện trong giờ
   mở cửa nếu active, không nghỉ, không trùng lớp và chưa quá tải.
2. Part-time khai báo availability trong thời hạn cho phép.
3. Admin tạo lớp, phân PT và công bố tuần.
4. Mở màn Lịch và booking, chuyển qua lại giữa tuần hiện tại/tuần kế tiếp.

Phải chứng minh:

- Part-time ngoài availability không được đề xuất.
- Một PT không được nhận hai lớp trùng giờ.
- Sau publish, booking chuyển `ASSIGNED` và có `classSessionId`.
- Mobile PT thấy lớp trạng thái Backend `PUBLISHED`.
- Mobile khách thấy PT của đúng buổi.
- Lớp/booking của hai tuần không bị trộn; tuần hiện tại vẫn xem được sau khi
  tuần kế tiếp bắt đầu nhận booking.

API availability hiện tại:

- Backend có `POST /coach-availabilities` để thêm,
  `PATCH /coach-availabilities/{availabilityId}` để đổi khoảng thời gian và
  `DELETE /coach-availabilities/{availabilityId}` để hủy ca.
- Mobile cho PT Part-time bật/tắt ca đã lưu và đồng bộ phần chênh lệch với
  Backend. Backend ghi audit khi hủy và chặn hủy nếu ca đang được dùng để phân
  một lớp `DRAFT`, `PUBLISHED` hoặc `IN_PROGRESS`.

## 5. Điểm danh và chốt lớp

1. PT đánh dấu từng khách `CHECKED_IN` hoặc `NO_SHOW`.
2. PT chốt lớp.
3. Admin thử mở lại lớp bằng lý do bắt buộc.

Phải chứng minh:

- Không chốt được khi còn booking chưa xử lý.
- Chốt lớp chuyển booking có mặt sang `COMPLETED`.
- Session ledger chỉ cộng đúng một buổi cho đúng package.
- Retry cùng idempotency key không cộng buổi lần hai.
- Mở lại hoàn tác đúng ledger và có audit log.

## 6. Hoàn tất 12 buổi và mua tiếp

1. Hoàn tất đủ 12 booking của cùng một package.
2. PT nhập số đo cuối và submit.
3. Admin duyệt đánh giá.
4. Admin thu đủ tiền và tạo gói tiếp theo.

Phải chứng minh:

- Gói cũ: `AWAITING_ASSESSMENT` trước duyệt, `COMPLETED` sau duyệt.
- Mobile khách xem được so sánh số đo trước/sau.
- Gói mới có ID mới và tiến độ `0/12`.
- Booking mới tham chiếu package mới; lịch sử gói cũ không bị ghi đè.
- Sau khi gói mới được kích hoạt, Mobile vẫn mở được kết quả số đo của từng gói
  cũ từ `finalAssessments`, không lấy nhầm kết quả cũ làm kết quả gói hiện tại.

## 7. Báo cáo và audit

- Doanh thu bằng tổng payment `PAID` trong khoảng lọc.
- Số lớp, check-in, no-show và tỷ lệ lấp đầy khớp dữ liệu nguồn.
- Drill-down mở đúng payment/booking/class/package.
- Mọi thao tác nhạy cảm lưu actor, thời gian, target và lý do.

## Cổng hoàn thành

Chỉ gọi tích hợp hoàn chỉnh khi:

- Admin build và test xanh.
- Mobile typecheck và Expo bundle xanh.
- Backend test xanh trong môi trường có Docker/Testcontainers.
- Toàn bộ 7 phần trên được thực hiện với cùng một database.
- Không còn màn nào báo thành công trong khi API lỗi.
