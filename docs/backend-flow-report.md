# Báo cáo nghiệp vụ Backend — Gym Girl

**Phạm vi:** backend trong `apps/backend`  
**Ngày rà soát:** 25/08/2026  
**Nguồn đối chiếu:** controller, service, entity, migration, `README.md` và `Task.md`. Khi tài liệu và code khác nhau, báo cáo này ưu tiên code đang chạy.

## 1. Kiến trúc và nguyên tắc chung

Backend là REST API Spring Boot, dùng Java 17, Maven, PostgreSQL và Flyway. Mobile USER, Mobile PT và Admin Web dùng chung API và database; frontend không tự quyết định các nghiệp vụ quan trọng.

Luồng tổng quát:

```text
Client -> JWT/AccessControl -> Controller -> Service/Transaction
       -> Repository/JPA -> PostgreSQL
       -> AuditLog/Outbox -> Notification worker
```

Các nguyên tắc đang có:

- API nhận/trả DTO, không trả JPA Entity trực tiếp.
- Mutation kiểm tra role, ownership, branch scope, trạng thái và invariant.
- Tiền dùng `long` VND; số đo dùng `BigDecimal`.
- Thời gian lưu bằng UTC; mốc nghiệp vụ dùng `Asia/Ho_Chi_Minh`.
- UUID là khóa chính; số điện thoại được chuẩn hóa và unique.
- Audit log append-only, có actor, branch, action, before/after và request ID.
- Transaction, pessimistic lock và idempotency được dùng ở các flow có tranh chỗ hoặc request lặp.

## 2. Vai trò và phạm vi dữ liệu

Backend hiện chỉ có ba role:

| Role | Quyền nghiệp vụ chính |
|---|---|
| `USER` | Xem hồ sơ/gói của mình, xem lịch, đăng ký/hủy/đổi lịch của mình, xem thông báo |
| `PT` | Xem hồ sơ/lịch của mình, gửi lịch rảnh, xem lớp được phân, điểm danh, nhập đánh giá cuối đủ điều kiện |
| `ADMIN` | Quản lý khách, PT, chi nhánh, gói, thanh toán, xếp lớp, publish, đóng/mở lớp, duyệt đánh giá, báo cáo, audit |

Chưa có role `MANAGER` riêng. Quyền Admin đa chi nhánh được kiểm soát bằng permission và `AdminBranchAccess`:

- `MANAGE_BRANCHES`
- `MANAGE_ADMINS`
- `VIEW_ALL_BRANCHES`

Vì vậy một Admin có thể được giới hạn theo chi nhánh; Admin có `VIEW_ALL_BRANCHES` mới xem toàn bộ chi nhánh.

API quản trị nền tảng:

- `POST /admin/branches`: tạo chi nhánh (cần `MANAGE_BRANCHES`).
- `GET /admin/branches`: liệt kê chi nhánh trong phạm vi quyền.
- `GET /admin/branches/{branchId}/operation-settings`: đọc cấu hình vận hành của chi nhánh.
- `POST /admin/accounts`: tạo tài khoản Admin và gán quyền/branch access (cần `MANAGE_ADMINS`).

## 3. Đăng nhập OTP và phiên đăng nhập

### Luồng

1. Admin tạo trước tài khoản bằng số điện thoại.
2. Client gọi `POST /auth/otp/request` với `phone`, `deviceId`.
3. Backend chỉ chấp nhận số điện thoại đã đăng ký và tài khoản đang active.
4. OTP được hash, không lưu plaintext; challenge có TTL 5 phút.
5. Chờ gửi lại mặc định 60 giây; tối đa 5 lần sai; tối đa 5 lần gửi/giờ theo phone, IP và device.
6. Client gọi `POST /auth/otp/verify` với `challengeId`, `deviceId`, `code`.
7. Backend consume challenge và trả access token + refresh token.
8. Refresh token được hash, gắn với device và rotate mỗi lần refresh.
9. Logout hiện tại thu hồi một session; logout-all thu hồi mọi session.

### API

| Method | Endpoint | Mục đích |
|---|---|---|
| POST | `/auth/otp/request` | Tạo challenge OTP |
| POST | `/auth/otp/verify` | Đổi OTP lấy token |
| POST | `/auth/refresh` | Rotate refresh token |
| POST | `/auth/logout` | Thu hồi thiết bị hiện tại |
| POST | `/auth/logout-all` | Thu hồi toàn bộ thiết bị |
| GET | `/me` | Lấy account và role |
| GET | `/me/customer-profile` | Lấy hồ sơ, gói và số đo của USER |

Profile `dev` có OTP cố định `123456`; production không có OTP giả và cần adapter SMS thật.

## 4. Quản lý khách hàng

### Tạo khách

Admin gửi tên, phone, ngày sinh, health profile và branch. Backend tự tạo `UserAccount` role `USER`, chuẩn hóa phone, kiểm tra unique và ghi audit. Client không được tự gửi role, user ID hoặc status.

### Cập nhật và tìm kiếm

| Method | Endpoint | Mục đích |
|---|---|---|
| POST | `/customers` | Tạo khách + tài khoản USER |
| GET | `/customers` | Tìm theo tên/phone/status, có phân trang |
| GET | `/customers/{id}` | Chi tiết khách |
| PATCH | `/customers/{id}` | Cập nhật hồ sơ, phone hoặc trạng thái |

Không xóa cứng khách. Chuyển khách sang `INACTIVE` sẽ vô hiệu hóa đăng nhập OTP.

## 5. Danh mục và mua gói

### Danh mục hiện có

| Code | Giá | Capacity | Tổng buổi |
|---|---:|---:|---:|
| `GROUP_1_TO_5` | 2.600.000 | 5 khách/PT | 12 |
| `SMALL_GROUP_1_TO_2` | 3.600.000 | 2 khách/PT | 12 |
| `PERSONAL_1_TO_1` | 5.600.000 | 1 khách/PT | 12 |

Gói không gắn PT cố định. PT được phân theo từng lớp/khung giờ.

### API danh mục

- `GET /package-plans`
- `GET /package-plans/{packagePlanId}`

### Admin kích hoạt gói

`POST /customers/{customerId}/packages` thực hiện trong một transaction:

1. Kiểm tra Admin có quyền ở branch của khách.
2. Kiểm tra khách active và chưa có gói hiện hành.
3. Lấy giá, capacity và totalSessions từ database catalog.
4. Kiểm tra số tiền bằng đúng giá gói.
5. Tạo `CustomerPackage` trạng thái `ACTIVE`.
6. Tạo Payment trạng thái `PAID`.
7. Lưu số đo `INITIAL` và mục tiêu.
8. Ghi audit package/payment.

Payment hiện hỗ trợ `CASH` và `BANK_TRANSFER`; chưa tích hợp cổng thanh toán online.

`Idempotency-Key` giúp gửi lại request không tạo thêm gói/payment. Mỗi khách chỉ có một gói hiện hành trong các trạng thái `ACTIVE`, `PAUSED`, `AWAITING_ASSESSMENT`.

### Trạng thái gói

```text
ACTIVE -> PAUSED -> ACTIVE
ACTIVE --đủ 12 buổi--> AWAITING_ASSESSMENT
AWAITING_ASSESSMENT --Admin duyệt--> COMPLETED
```

Gói `PAUSED` chỉ được bảo lưu khi không còn booking mở (`REGISTERED`, `ASSIGNED`, `CHECKED_IN`). Không có cơ chế hết hạn theo ngày; dữ liệu hiện tập trung vào số buổi và trạng thái bảo lưu.

## 6. PT và lịch rảnh

### Admin quản lý PT

| Method | Endpoint | Mục đích |
|---|---|---|
| POST | `/coaches` | Tạo PT và tài khoản role `PT` |
| GET | `/coaches` | Danh sách PT theo branch |
| PATCH | `/coaches/{id}` | Cập nhật PT/status/employment |
| POST | `/coaches/{id}/availabilities` | Admin thêm lịch rảnh |
| POST | `/coaches/{id}/leaves` | Admin thêm lịch nghỉ |
| GET | `/coaches/{id}/schedule` | Xem lịch rảnh/nghỉ |
| GET | `/me/coach` | PT xem hồ sơ của mình |
| GET | `/me/coach/classes` | PT xem lớp được phân |
| GET | `/me/coach/final-assessments` | PT xem hồ sơ đánh giá cuối |

PT có `FULL_TIME` hoặc `PART_TIME`.

### PT gửi lịch tuần

- PT gửi/sửa lịch trong khoảng **Thứ Hai 00:00 đến Thứ Sáu 22:00** trước tuần tập.
- Sau hạn, chỉ Admin được override và phải nhập lý do.
- Khoảng rảnh trùng nhau bị từ chối.
- Lịch nghỉ làm PT không khả dụng trong phần thời gian giao nhau.
- Nếu lịch rảnh đã được dùng để mở lớp, PT không tự xóa được; Admin phải đổi PT trước.
- PT gửi yêu cầu thay đổi loại employment/lịch qua `/me/coach/change-requests`; Admin duyệt tại `/admin/coach-change-requests`.

## 7. Chu kỳ lịch tuần

Một `ScheduleWeek` bắt đầu vào 00:00 Thứ Hai, tính theo `Asia/Ho_Chi_Minh`.

| Trạng thái | Ý nghĩa thực tế |
|---|---|
| `PLANNED` | Chưa đến cửa sổ PT |
| `PT_AVAILABILITY_OPEN` | Đang nhận lịch rảnh PT |
| `PREPARING_CUSTOMER_BOOKING` | Chuẩn bị mở đăng ký khách |
| `CUSTOMER_BOOKING_OPEN` | Khách được đăng ký |
| `SCHEDULING` | Đã khóa nhu cầu, Admin đang xếp lớp |
| `PUBLISHED` | Đã có lớp và PT, lịch được công bố |
| `IN_PROGRESS` | Đang diễn ra tuần tập |
| `COMPLETED` | Tuần đã kết thúc |

Mốc publish của code hiện tại là **Chủ Nhật 18:00–22:00**. Logic lifecycle khóa cửa sổ đăng ký khách từ **Chủ Nhật 21:00** để Admin có thời gian xếp lớp; đây là mốc đang chạy trong code và cần thống nhất với tài liệu/FE nếu nơi nào còn hiển thị 18:00.

Job đồng bộ lịch chạy mỗi 15 phút, có ShedLock và tự tạo tuần hiện tại/tuần sau nếu thiếu. Job dùng timezone `Asia/Ho_Chi_Minh` và idempotent.

API:

- `GET /schedule-weeks?branchId=...`
- `GET /schedule-weeks/current?branchId=...`
- `GET /me/schedule?week=current|next`

## 8. USER đăng ký, hủy và đổi lịch

### Đăng ký

`POST /me/bookings` chỉ cho role `USER`:

1. Backend tự lấy customer từ JWT.
2. Lấy gói `ACTIVE` hiện tại và branch/package type tương ứng.
3. Kiểm tra còn buổi.
4. Kiểm tra ca đúng giờ tròn, trong **05:00–22:00**, mỗi ca 1 giờ.
5. Khóa ca dưới 60 phút trước giờ bắt đầu.
6. Chặn một khách có hơn một booking hoạt động trong cùng ngày Việt Nam.
7. Kiểm tra tuần đang cho phép đăng ký.
8. Trước publish tạo booking `REGISTERED`.
9. Sau publish tìm lớp đúng package type còn chỗ và gán booking vào lớp.
10. Ghi audit.

Sau publish, capacity được khóa trong transaction để tránh hai khách chiếm cùng chỗ cuối. Không có waitlist ở v1.

### Trạng thái booking

```text
REGISTERED -> ASSIGNED -> CHECKED_IN -> COMPLETED
                         \-> NO_SHOW
REGISTERED/ASSIGNED -> CANCELLED
REGISTERED (chưa có lớp, ca đã kết thúc) -> EXPIRED
```

- `REGISTERED`: khách đã chọn giờ, chưa được xếp lớp/PT.
- `ASSIGNED`: đã có lớp/PT.
- `CHECKED_IN`: PT xác nhận có mặt.
- `NO_SHOW`: không đến, không trừ buổi.
- `COMPLETED`: lớp đóng, đã trừ buổi.
- `CANCELLED`: khách hủy hoặc booking cũ bị thay bằng lịch mới.
- `EXPIRED`: scheduler tự đóng booking `REGISTERED` chưa được phân lớp/PT sau khi ca đã kết thúc; không trừ buổi.

### Hủy

`DELETE /me/bookings/{id}` chỉ hủy được booking `REGISTERED` hoặc `ASSIGNED` và phải còn ít nhất 60 phút. Vì vậy lỗi `BOOKING_CANCELLATION_LOCKED` là đúng khi lịch đã qua hoặc đã vào vùng khóa.

### Đổi lịch

`PATCH /me/bookings/{id}/reschedule` dùng `Idempotency-Key` và transaction atomic:

1. Khóa booking cũ.
2. Kiểm tra booking cũ và giờ mới đều chưa vào vùng 60 phút.
3. Kiểm tra gói, ngày, tuần và capacity.
4. Tạo/giữ booking mới.
5. Chỉ khi booking mới thành công mới chuyển booking cũ sang `CANCELLED`.
6. Nếu lỗi, booking cũ vẫn còn nguyên.

## 9. Admin tính nhu cầu, mở lớp và publish

### Tính nhu cầu

`GET /booking-demands?branchId=...&scheduleWeekId=...` gom booking theo:

```text
branch + ngày + giờ + package type
```

Backend tính:

```text
classCount = ceil(bookingCount / capacity)
```

Kết quả gồm số khách, số lớp, số PT cần, capacity dự kiến và thiếu PT.

### Xếp lớp

1. Admin gọi `POST /schedule-weeks/{id}/sessions` để mở đúng số lớp.
2. Mỗi lớp có một package type, capacity và một giờ.
3. Admin gán PT bằng `PUT /class-sessions/{id}/coach`.
4. Backend chặn PT trùng giờ, không khả dụng hoặc khác branch.
5. Có thể bỏ PT bằng `DELETE /class-sessions/{id}/coach` khi lớp còn phù hợp.

### Publish

`POST /schedule-weeks/{id}/publish` chỉ chạy trong cửa sổ publish và yêu cầu:

- Đủ lớp theo nhu cầu.
- Mọi lớp có PT.
- PT không trùng lịch/nghỉ.
- Đủ capacity để chứa toàn bộ booking.
- Booking được phân vào lớp cùng giờ, cùng package type.

Publish có idempotency và ghi outbox event `SCHEDULE_PUBLISHED` trong cùng transaction.

## 10. PT điểm danh và chốt lớp

### Điểm danh

`PUT /class-sessions/{classSessionId}/attendance/{bookingId}` chỉ cho PT đang phụ trách lớp:

- `CHECKED_IN`: khách có mặt.
- `NO_SHOW`: khách không đến.
- Không cho sửa lớp của PT khác hoặc booking không thuộc lớp.

### Chốt lớp

`POST /class-sessions/{id}/close`:

1. PT phụ trách lớp gửi `Idempotency-Key`.
2. Backend bắt buộc mọi booking đã được xử lý, không còn `ASSIGNED`.
3. `CHECKED_IN` chuyển `COMPLETED`.
4. Mỗi booking `COMPLETED` tạo một session ledger và tăng `completedSessions` đúng một lần.
5. `NO_SHOW` không trừ buổi.
6. Đủ `totalSessions` thì gói chuyển `AWAITING_ASSESSMENT`.
7. Lớp chuyển `CLOSED` và ghi audit.

Admin có thể `POST /class-sessions/{id}/reopen` với lý do. Reopen rollback ledger và tiến độ trong transaction, nhưng bị chặn nếu đã tạo assessment cuối cho package liên quan.

## 11. Đánh giá cuối gói và mua gói tiếp

### Đánh giá cuối

Khi đủ 12 buổi, package chuyển `AWAITING_ASSESSMENT` và không nhận booking mới.

1. Admin xem hàng đợi `GET /admin/final-assessments`.
2. Admin phân PT bằng `PUT /customer-packages/{id}/final-assessment/assignee`.
3. PT đủ điều kiện gửi số đo cuối và nhận xét qua `POST .../submit`.
4. Admin duyệt hoặc từ chối qua `POST .../review`.
5. Duyệt chuyển assessment `APPROVED`, package `COMPLETED`.
6. Từ chối bắt buộc lý do; PT sửa và gửi lại.

Backend lưu số đo đầu/cuối và tính chênh lệch. BMI được tính từ chiều cao/cân nặng khi trả response, không lưu cột riêng.

### Mua gói tiếp

Không update đè gói cũ. Mua tiếp tạo `CustomerPackage` mới, payment mới, số đo đầu mới và giữ nguyên lịch sử gói cũ. Constraint chỉ ngăn tạo gói mới khi khách còn gói hiện hành.

## 12. Thông báo, audit và báo cáo

### Thông báo

- Có `UserNotification` để Mobile đọc và đánh dấu đã đọc.
- Có outbox, claim, retry, backoff và ShedLock.
- Reminder mặc định trước lớp 120 phút cho USER và PT.
- Hiện `LoggingNotificationAdapter` chỉ ghi log; chưa gửi SMS/FCM thật.

API notification:

- `GET /me/notifications`
- `PATCH /me/notifications/{id}/read`
- `PATCH /me/notifications/read-all`

### Audit

Audit được ghi cho tạo/cập nhật khách, payment, package, booking, phân PT, publish, điểm danh, close/reopen và assessment. Không có API sửa/xóa audit.

### Báo cáo

Admin dùng:

- `GET /admin/reports`
- `GET /admin/reports/drill-down`

Báo cáo gồm doanh thu, payment, số gói, lớp, capacity, check-in, no-show, hủy, tải PT, khách mới/mua lại và trạng thái package; có filter thời gian, branch, PT và package type.

## 13. Dữ liệu lịch đã qua

Backend **không xóa cứng** booking/lớp đã qua. `GET /me/bookings` hiện trả cả lịch sử; Mobile/Admin phải phân loại theo `startsAt` và `status` để đưa vào “Sắp tới”, “Đã hoàn thành”, “Đã hủy” hoặc “Không đến”.

Scheduler `booking_expiration` chạy mỗi phút. Nó chỉ chuyển booking `REGISTERED` chưa có `classSessionId` và đã qua `endsAt` sang `EXPIRED`; booking đã phân PT không bị tự động đổi trạng thái vì PT vẫn phải điểm danh/chốt lớp.

Đây là chủ ý để giữ tiến độ gói, session ledger, attendance, assessment và báo cáo. Lịch cũ có thể được archive sau này, nhưng không nên xóa booking/ledger gốc.

## 14. Những phần đã có và những phần cần lưu ý

### Đã có trong backend

- OTP/JWT/refresh session/rate limit.
- USER, PT, ADMIN và branch scope.
- Customer + health profile.
- Ba package plan, payment, initial measurement và goal.
- PT full-time/part-time, availability/leave.
- Chu kỳ tuần, cửa sổ đăng ký và tự đồng bộ tuần.
- Booking capacity, chống tranh chỗ, hủy, đổi lịch, idempotency.
- Tính nhu cầu, mở lớp, gán PT và publish.
- Điểm danh, close/reopen, session ledger.
- Assessment cuối gói và mua gói tiếp.
- Notification outbox, reminder, audit, report.
- Docker/PostgreSQL/Flyway/Actuator/Prometheus/CI/staging runbook.

### Cần kiểm tra hoặc hoàn thiện trước khi ghép production

1. **Role Manager chưa tồn tại:** hiện chỉ có ADMIN branch scope; nếu cần Manager phải thiết kế role/permission và API riêng.
2. **Notification thật chưa tích hợp:** adapter hiện chỉ log, chưa gửi SMS/push.
3. **Mốc deadline phải thống nhất:** code đang khóa đăng ký khách lúc Chủ Nhật 21:00; một số tài liệu cũ còn ghi 18:00.
4. **Danh sách booking trả cả lịch cũ:** frontend phải lọc đúng theo thời gian; backend giữ dữ liệu để báo cáo.
5. **Payment mới là ghi nhận tại quầy/chuyển khoản:** chưa có webhook đối soát cổng thanh toán.
6. **Integration test cần chạy trong môi trường có Docker/Testcontainers** trước khi kết luận release xanh.
7. **Cần test E2E ba client trên cùng database** sau mỗi thay đổi lịch/booking để tránh lệch date, timezone và trạng thái.

## 15. Flow chuẩn từ đầu đến cuối

```text
Admin tạo branch/USER/PT
  -> Admin tạo khách
  -> Admin chọn package + ghi payment + số đo đầu + mục tiêu
  -> PT gửi lịch rảnh tuần kế tiếp
  -> USER xem ca và gửi booking
  -> Admin xem demand
  -> Admin mở lớp, gán PT, publish
  -> Booking REGISTERED -> ASSIGNED
  -> PT điểm danh CHECKED_IN/NO_SHOW
  -> PT close lớp
  -> CHECKED_IN -> COMPLETED, trừ 1 buổi
  -> Đủ 12 buổi: package AWAITING_ASSESSMENT
  -> PT nhập số đo cuối/nhận xét
  -> Admin approve
  -> Package COMPLETED
  -> Khách mua tiếp: tạo package mới, giữ lịch sử cũ
```

## 16. Kết luận

Backend hiện đã bao phủ gần như toàn bộ nghiệp vụ lõi của phòng gym: tài khoản, khách, gói, PT, lịch tuần, booking, phân lớp, điểm danh, tiến độ 12 buổi, đánh giá cuối, báo cáo và branch scope. Các vấn đề cần ưu tiên trước khi ghép/đưa production là thống nhất deadline tuần, lọc lịch quá khứ ở client, tích hợp notification/payment thật và chạy lại đầy đủ integration/E2E test với PostgreSQL.
