# Women Gym Monorepo

Monorepo cho hệ thống quản lý phòng gym nữ, gồm Backend Spring Boot, Admin Web
React và ứng dụng Mobile React Native/Expo.

## Cấu trúc monorepo

```text
.
├── apps/
│   ├── backend/            # Spring Boot + Maven
│   ├── admin-web/          # React + TypeScript + Vite
│   └── mobile/             # React Native + Expo
├── packages/
│   └── contracts/          # TypeScript contracts và smoke-test tích hợp
├── infrastructure/
│   ├── docker-compose.yml  # PostgreSQL local
│   ├── compose.staging.yml # Staging HTTPS
│   └── ops/                # Backup, monitoring và staging scripts
├── docs/
├── postman/
└── .github/                # CI, security scan và Dependabot
```

Dependencies, file build và cấu hình `.env` không được commit. Hai frontend
dùng chung package local `@women-gym/contracts` từ `packages/contracts/`.

## Chạy frontend

```bash
# Admin Web
cd apps/admin-web
npm ci
npm run dev

# Mobile / Expo
cd apps/mobile
npm ci
npm run dev
```

Kiểm tra toàn bộ monorepo sau khi Backend đang chạy ở cổng `8080`:

```bash
cd packages/contracts
npm ci
npm run verify:workspace
```

## Stack ban đầu

- Java 17
- Spring Boot 3.5.16
- Maven
- PostgreSQL 16
- Spring Data JPA
- Flyway
- Spring Security
- Actuator
- JUnit 5 + Testcontainers

Java 17 được chọn vì máy hiện tại đang có Java 17 và tài liệu cho phép dùng Java 17 khi hạ tầng chưa có Java 21.

## Chạy local

```bash
docker compose -f infrastructure/docker-compose.yml up -d postgres
cd apps/backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=dev
```

Health check:

```bash
curl http://localhost:8080/actuator/health
```

Staging gần production được dựng bằng PostgreSQL, app non-root và Caddy HTTPS:

```bash
./infrastructure/ops/staging/generate-env.sh
./infrastructure/ops/staging/deploy.sh
./infrastructure/ops/staging/smoke-test.sh
```

Chi tiết vận hành và nghiệm thu nằm trong `docs/staging-runbook.md`.

Không có profile mặc định. Mỗi môi trường phải chọn profile rõ ràng; production
chạy với `SPRING_PROFILES_ACTIVE=prod`.

Trong IntelliJ, import Maven project `apps/backend/pom.xml`, sau đó chọn Run
Configuration `Gym Girl Be (local)`. Cấu hình này tự bật profile `dev`;
PostgreSQL local dùng các giá trị trong `apps/backend/.env` và cổng `5433` để
không xung đột với PostgreSQL khác trên máy.

`apps/backend/.env` là nguồn cấu hình local duy nhất cho database, JWT, OTP,
booking, timezone, CORS và logging. File này bị Git ignore và không được đưa
lên repository.

## Dữ liệu hệ thống và seed môi trường dev

Flyway luôn tạo ba role `USER`, `PT`, `ADMIN` và các permission nền tảng ở mọi
môi trường. Đây là dữ liệu tham chiếu mà nghiệp vụ cần để hoạt động, không chứa
tài khoản hoặc secret.

Khi chạy profile `dev`, Flyway tạo:

- Chi nhánh mặc định: `DEFAULT`
- Số điện thoại Admin dev: `0900000000`

Chi nhánh và Admin mẫu được đặt riêng trong `db/dev-migration`, không chạy với
profile `prod`.

## Đăng nhập bằng OTP

Tài khoản phải được Admin tạo trước. Ở profile `dev`, OTP cố định là
`123456`; profile production không cung cấp OTP giả và phải tích hợp nhà cung
cấp SMS trước khi sử dụng.

| Method | Endpoint | Xác thực | Mục đích |
| --- | --- | --- | --- |
| `POST` | `/auth/otp/request` | Public | Tạo challenge OTP cho phone đã đăng ký |
| `POST` | `/auth/otp/verify` | Public | Đổi OTP lấy access và refresh token |
| `POST` | `/auth/refresh` | Public | Xoay vòng refresh token |
| `POST` | `/auth/logout` | Bearer | Thu hồi phiên của refresh token |
| `POST` | `/auth/logout-all` | Bearer | Thu hồi toàn bộ phiên của tài khoản |
| `GET` | `/me` | Bearer | Lấy tài khoản và role hiện tại |

Access token có thời hạn mặc định 20 phút. Refresh token có thời hạn mặc định
14 ngày, được lưu dạng hash, gắn với `deviceId` và xoay vòng sau mỗi lần làm
mới. FE phải thay cả access token và refresh token bằng cặp mới sau khi gọi
`/auth/refresh`.

## Phân quyền và phạm vi chi nhánh

- Role hệ thống chỉ gồm `USER`, `PT`, `ADMIN`.
- Permission Admin gồm `MANAGE_BRANCHES`, `MANAGE_ADMINS`,
  `VIEW_ALL_BRANCHES`.
- JWT chỉ mang role. Permission và quyền truy cập chi nhánh luôn được kiểm tra
  lại từ database.
- Service nghiệp vụ phải dùng actor lấy từ JWT để kiểm tra self-scope,
  PT được phân và branch scope; không tin `userId`, role hoặc `branchId` do
  client gửi.

## Cấu trúc package

Project chia theo feature để mỗi nghiệp vụ nằm tập trung một chỗ:

```text
com.gymgirl.backend
├── audit
│   ├── entity
│   ├── model
│   ├── repository
│   └── service
├── auth
│   ├── controller
│   ├── dto/request
│   ├── dto/response
│   ├── entity
│   ├── mapper
│   ├── repository
│   ├── security
│   └── service
├── booking
│   ├── controller
│   ├── dto
│   ├── entity
│   ├── mapper
│   ├── model
│   ├── repository
│   └── service
├── catalog
│   ├── controller
│   ├── dto/response
│   ├── entity
│   ├── mapper
│   ├── model
│   ├── repository
│   └── service
├── coach
│   ├── controller
│   ├── dto/request
│   ├── dto/response
│   ├── entity
│   ├── mapper
│   ├── model
│   ├── repository
│   └── service
├── access
│   ├── entity
│   ├── model
│   ├── repository
│   └── service
├── common
│   ├── api
│   ├── mapper
│   └── util
├── config
├── customer
│   ├── controller
│   ├── dto/request
│   ├── dto/response
│   ├── entity
│   ├── mapper
│   ├── model
│   ├── repository
│   └── service
├── exception
├── membership
│   ├── controller
│   ├── dto/request
│   ├── dto/response
│   ├── entity
│   ├── mapper
│   ├── model
│   ├── repository
│   └── service
├── observability
├── schedule
│   ├── controller
│   ├── dto/response
│   ├── entity
│   ├── mapper
│   ├── model
│   ├── repository
│   └── service
└── security
```

Feature mới tiếp tục cùng quy ước, ví dụ
`customer/{controller,dto,entity,mapper,repository,service}`. DTO ưu tiên
`record`; service dùng constructor injection do Lombok sinh; JPA Entity không
dùng `@Data`. Mapping Entity ↔ DTO dùng MapStruct với cấu hình báo lỗi khi bỏ
sót target field.

## Quy ước API

- API chỉ nhận request DTO và trả response DTO; không expose JPA Entity.
- Success response chỉ gồm `success`, `message`, `data`; HTTP status không lặp
  lại trong body và không trả `code=SUCCESS`.
- Error response dùng chung các trường `timestamp`, `status`, `code`,
  `message`, `path`, `requestId` và `fieldErrors` khi validation thất bại.
- Mỗi lỗi nghiệp vụ có `code` ổn định theo feature, ví dụ
  `CUSTOMER_PACKAGE_ALREADY_ACTIVE`, `BOOKING_SLOT_FULL`; service không tự
  ghi đè message của `ErrorCode`.
- Client có thể gửi `X-Request-ID`; nếu thiếu hoặc dài quá 100 ký tự, backend
  tự sinh UUID.
- Tham số `size` của API phân trang được giới hạn tối đa 100.
- Tiền VND dùng `long`; số đo cơ thể dùng `BigDecimal`.

## Quản lý khách hàng

Admin tạo Customer cùng UserAccount role `USER` bằng số điện thoại. Backend
chuẩn hóa phone, kiểm tra unique và không nhận role, userId hoặc trạng thái từ
request tạo mới. Vì phòng gym chỉ phục vụ nữ, hồ sơ không yêu cầu field giới
tính.

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `POST` | `/customers` | Admin tạo khách và health profile |
| `GET` | `/customers?branchId=...` | Tìm theo tên/phone, trạng thái và phân trang |
| `GET` | `/customers/{id}` | Xem chi tiết khách |
| `PATCH` | `/customers/{id}` | Cập nhật hồ sơ, phone hoặc trạng thái |

Không có API xóa cứng. Khi chuyển Customer sang `INACTIVE`, UserAccount cũng
bị vô hiệu hóa và không thể đăng nhập OTP.

## Danh mục gói tập

Ba gói tập được lưu trong database để FE/Admin chọn bằng `id`; FE không
hard-code giá, sức chứa hoặc tổng số buổi:

| Code | Giá | Sức chứa | Tổng buổi |
| --- | ---: | ---: | ---: |
| `GROUP_1_TO_5` | 2.600.000 VND | 5 | 12 |
| `SMALL_GROUP_1_TO_2` | 3.600.000 VND | 2 | 12 |
| `PERSONAL_1_TO_1` | 5.600.000 VND | 1 | 12 |

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `GET` | `/package-plans` | Danh sách gói đang hoạt động |
| `GET` | `/package-plans/{id}` | Chi tiết một gói đang hoạt động |

Catalog không chứa PT cố định. Khi tạo gói cho khách ở task tiếp theo, Backend
lưu bản tham chiếu package plan và dùng `totalSessions` từ database.

## Kích hoạt gói khách hàng

Admin tạo gói bằng một transaction gồm CustomerPackage, Payment,
PackageMeasurement loại `INITIAL` và TrainingGoal. Backend lấy giá, capacity và
totalSessions từ catalog; request chỉ thành công khi thanh toán đủ và có chiều
cao/cân nặng ban đầu.

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `POST` | `/customers/{id}/packages` | Thu tiền và kích hoạt gói |
| `GET` | `/customers/{id}/packages` | Xem lịch sử gói của khách |

`POST` bắt buộc header `Idempotency-Key` tối đa 100 ký tự. Gửi lại cùng key và
cùng nội dung trả lại gói đã tạo, không tạo thêm payment. Một khách chỉ có một
gói hiện hành.

Số đo lưu bằng `BigDecimal`: chiều cao, cân nặng, tỷ lệ mỡ, khối lượng cơ, mỡ
nội tạng và các vòng ngực/eo/bụng/mông/đùi/tay. BMI không lưu trong database;
Backend tính từ chiều cao và cân nặng khi trả response.

## Quản lý PT và thời gian khả dụng

Admin tạo PT bằng số điện thoại, chọn `FULL_TIME` hoặc `PART_TIME`, cập nhật
trạng thái và quản lý lịch nghỉ. PT đăng nhập OTP bằng UserAccount role `PT`,
xem hồ sơ của mình và gửi khoảng thời gian rảnh; các khoảng rảnh hoặc khoảng
nghỉ trùng nhau bị từ chối.

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `POST/GET` | `/coaches` | Admin tạo và liệt kê PT theo chi nhánh |
| `PATCH` | `/coaches/{id}` | Admin cập nhật PT |
| `GET` | `/me/coach` | PT xem hồ sơ của mình |
| `POST` | `/coach-availabilities` | PT thêm lịch rảnh của mình |
| `PATCH` | `/coach-availabilities/{id}` | PT/Admin cập nhật lịch rảnh |
| `DELETE` | `/coach-availabilities/{id}` | PT hủy lịch rảnh chưa được dùng để phân lớp |
| `POST` | `/coaches/{id}/availabilities` | Admin thêm lịch rảnh cho PT |
| `POST` | `/coaches/{id}/leaves` | Admin ghi nhận lịch nghỉ |
| `GET` | `/coaches/{id}/schedule` | Xem lịch rảnh và nghỉ theo khoảng |

Lịch nghỉ được phép giao với lịch rảnh và có ý nghĩa PT không khả dụng trong
phần giao nhau. PT chỉ gửi/sửa lịch tuần sau khi trạng thái tuần là
`PT_AVAILABILITY_OPEN`; ngoài thời hạn chỉ Admin được override và bắt buộc
nhập `overrideReason`.
Khi một khoảng rảnh đã được dùng cho lớp `DRAFT`, `PUBLISHED` hoặc
`IN_PROGRESS`, PT không thể tự hủy; Admin phải đổi PT phụ trách lớp trước.

## Chu kỳ lịch tuần

Mỗi `ScheduleWeek` thuộc một chi nhánh và đại diện cho tuần tập bắt đầu vào
00:00 Thứ Hai. Backend lưu thời gian ở UTC nhưng tính toàn bộ mốc nghiệp vụ
theo `Asia/Ho_Chi_Minh`.

| Trạng thái | Khoảng thời gian |
| --- | --- |
| `PT_AVAILABILITY_OPEN` | Thứ Hai 00:00 đến Thứ Năm 22:00 của tuần trước |
| `PREPARING_CUSTOMER_BOOKING` | Thứ Năm 22:00 đến Thứ Sáu 00:00 |
| `CUSTOMER_BOOKING_OPEN` | Thứ Sáu 00:00 đến Chủ nhật 18:00 |
| `SCHEDULING` | Từ Chủ nhật 18:00 đến khi Admin publish |
| `PUBLISHED` | Đã publish và chưa bắt đầu tuần tập |
| `IN_PROGRESS` | Trong tuần tập |
| `COMPLETED` | Tuần tập đã kết thúc |

`PLANNED` dùng cho tuần chưa tới cửa sổ PT gửi lịch. Trạng thái `PUBLISHED`
chỉ được tạo bởi thao tác publish sau khi backend kiểm tra số lớp, sức chứa,
booking và PT. Job chỉ tạo tuần hiện tại/tuần sau và đồng bộ các chuyển trạng
thái theo thời gian; chạy lại không tạo bản ghi trùng.

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `GET` | `/schedule-weeks?branchId=...` | Admin xem tuần hiện tại và tuần sau |
| `GET` | `/schedule-weeks/current?branchId=...` | Contract `{current,next}` ổn định cho client |

## Đăng ký ca tập

USER gửi `startsAt` qua `POST /me/bookings`; backend tự lấy khách, chi nhánh
và loại gói ACTIVE. Ca dài một giờ, bắt đầu đúng giờ từ 05:00 đến 21:00
(kết thúc lúc 22:00) và
nhận đăng ký ban đầu khi tuần ở `CUSTOMER_BOOKING_OPEN`. Sau publish, request
chỉ thành công khi một lớp đúng loại gói còn chỗ; backend khóa lớp trong
transaction nên hai khách không thể cùng chiếm chỗ cuối. `GET /me/bookings`
chỉ trả lịch của tài khoản hiện tại.

`DELETE /me/bookings/{id}` hủy booking `REGISTERED`/`ASSIGNED` trước giờ tập
ít nhất 60 phút và trả chỗ ngay, không có waitlist trong v1. Mỗi khách chỉ có
một booking hoạt động trong một ngày theo `Asia/Ho_Chi_Minh`;
`CANCELLED`/`NO_SHOW` cho phép đăng ký lại, còn `CHECKED_IN`/`COMPLETED` vẫn
chặn ca khác trong ngày.

`PATCH /me/bookings/{id}/reschedule` bắt buộc `Idempotency-Key`. Backend khóa
booking cũ và chỗ mới trong cùng transaction, kiểm tra gói/ngày/capacity và
hai mốc 60 phút, sau đó mới hủy booking cũ. Nếu giữ chỗ mới thất bại thì toàn
bộ transaction rollback và lịch cũ không thay đổi.

Admin gọi
`GET /booking-demands?branchId=...&scheduleWeekId=...` để xem nhu cầu tách
theo giờ và loại gói. Mỗi nhóm trả số khách, số lớp, số chỗ dự kiến và số PT
cần; số PT khả dụng/thiếu được tính chung cho toàn khung giờ để một PT không
bị đếm cho nhiều loại lớp cùng lúc.

## Xếp lớp và công bố lịch

Từ 18:00 đến 22:00 Chủ nhật, Admin mở đúng số lớp do báo cáo nhu cầu yêu cầu,
gán một PT khả dụng cho mỗi lớp và công bố lịch. Backend chặn một PT ở hai lớp
cùng giờ. Khi publish, booking được tự chia vào lớp cùng giờ, cùng loại gói và
đúng sức chứa; không có quan hệ PT cố định theo khách.

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `POST` | `/schedule-weeks/{id}/sessions` | Mở đúng số lớp cho một nhóm nhu cầu |
| `PUT` | `/class-sessions/{id}/coach` | Gán hoặc đổi PT của lớp nháp |
| `POST` | `/schedule-weeks/{id}/publish` | Kiểm tra, chia booking và công bố lịch |

Publish bắt buộc `Idempotency-Key` tối đa 100 ký tự. Hai request đồng thời
cùng key chỉ công bố một lần. Sự kiện `SCHEDULE_PUBLISHED` được ghi vào
`outbox_events` trong cùng transaction để worker thông báo xử lý sau.

## Lịch tuần trên Mobile USER

USER gọi `GET /me/schedule?week=current|next`. Backend tự lấy gói `ACTIVE`,
chi nhánh và loại gói của tài khoản; client không truyền các ID này nên không
thể xem nhầm lịch của khách hoặc loại gói khác.

Trước publish, API trả đủ các ca 05:00–22:00 của bảy ngày cùng trạng thái
`BOOKING_OPEN`, `REGISTERED`, `NOT_OPEN` hoặc `LOCKED`. Sau publish chỉ trả
các khung giờ đã mở cho đúng loại gói, kèm `remainingCapacity` và trạng thái
`AVAILABLE`/`FULL`. Ca cách giờ hiện tại dưới 60 phút luôn có
`registrationLocked=true`.

## Logging và Audit

- Mỗi request nhận hoặc tự sinh `X-Request-ID`; access log có requestId,
  method, path, status, duration và errorCode.
- Không log request body. Dữ liệu audit tự che OTP, token, số điện thoại,
  ghi chú sức khỏe và mã tham chiếu thanh toán.
- `audit_logs` chỉ được append. Hibernate đánh dấu entity bất biến và
  PostgreSQL trigger chặn `UPDATE`/`DELETE`; không cung cấp API sửa hoặc xóa.

## Continuous Integration

GitHub Actions chạy Backend từ `apps/backend`, Admin Web từ `apps/admin-web`,
Mobile từ `apps/mobile` và contracts từ `packages/contracts`. Pipeline Backend
dùng Java 17, Maven cache và Docker trên Ubuntu runner để chạy PostgreSQL
Testcontainers, Flyway và security test.

## Quy tắc triển khai

- Mỗi thay đổi nghiệp vụ cần có test phù hợp và chạy đúng pipeline của app bị
  ảnh hưởng.
- Không expose JPA Entity trực tiếp qua API.
- Không hard-code 12 buổi; luôn dùng `totalSessions`.
- Tiền dùng số nguyên VND; số đo dùng `BigDecimal`.
- Thời gian lưu UTC, nghiệp vụ lịch dùng `Asia/Ho_Chi_Minh`.
- Mọi mutation nhạy cảm phải có transaction, authorization và AuditLog.
