# TASK — GYM GIRL BACKEND

Nguồn yêu cầu: `Bao-cao-Backend-Women-Gym-Spring-Boot-v1.8.docx`.

Mục tiêu: xây Backend dùng chung cho Mobile USER, Mobile PT và Admin Web. Làm từ trên xuống; chỉ bắt đầu task khi các task phụ thuộc đã hoàn thành và có test.

## Cách sử dụng

- `[ ]` Chưa làm.
- `[-]` Đang làm.
- `[x]` Hoàn thành và đã kiểm thử.
- Mỗi task phải cập nhật: code, migration, test, API docs và ghi chú quyết định quan trọng.
- Không chuyển task sang `[x]` nếu Definition of Done chưa đạt.
- P0: luồng sống còn; P1: vận hành lịch/lớp; P2: hoàn thiện và hardening.

## Trạng thái project hiện tại

- [x] Tạo thư mục project `Gym Girl Be`.
- [x] Tạo Maven project và cấu trúc package `com.gymgirl.backend`.
- [x] Thêm Spring Web, Validation, Security, JPA, PostgreSQL, Flyway và Actuator.
- [x] Tạo profile `dev`, `test`, `staging`, `prod`.
- [x] Tạo Docker Compose PostgreSQL 16.
- [x] Tạo `.env.example`, `.gitignore` và cấu hình health endpoint.
- [x] Tạo Maven Wrapper và xác nhận `./mvnw clean verify`.
- [ ] Khởi động PostgreSQL và xác nhận app kết nối thành công.
- [ ] Tạo migration nền tảng đầu tiên.

---

# PHASE 0 — NỀN TẢNG BẮT BUỘC

Chỉ bắt đầu Customer, Package, Payment, Booking và Scheduling sau khi hoàn thành CFG-01 → CFG-04, SEC-01, API-01, OPS-01 và CI-01.

## CFG-01 — Khởi tạo Maven, Java và profiles

Phụ thuộc: không.

- [x] Dùng Java 17 theo hạ tầng hiện tại; giữ khả năng nâng lên Java 21.
- [x] Khóa Spring Boot ở một phiên bản cụ thể.
- [x] Tạo package gốc `com.gymgirl.backend`.
- [x] Tạo cấu hình `dev/test/staging/prod`.
- [x] Sinh Maven Wrapper và có đủ `.mvn/wrapper`, `mvnw`, `mvnw.cmd`.
- [x] Chạy `./mvnw clean verify`.
- [ ] Chạy app với profile `dev`.
- [ ] Kiểm tra `GET /actuator/health` trả `UP`.

Done khi: build sạch bằng Maven Wrapper; profile hoạt động; health check thành công.

## CFG-02 — PostgreSQL local

Phụ thuộc: CFG-01.

- [x] Compose dùng PostgreSQL 16, volume bền vững và health check.
- [x] Database/user riêng, không dùng superuser trong app.
- [x] Secret local đọc từ `.env`, `.env` không được commit.
- [ ] Chạy `docker compose up -d postgres`.
- [ ] Chạy `docker compose ps` và xác nhận trạng thái healthy.
- [ ] Xác nhận app kết nối được PostgreSQL.

Done khi: PostgreSQL healthy và app kết nối thành công.

## CFG-03 — Flyway baseline

Phụ thuộc: CFG-02.

- [ ] Tạo `V1__create_identity_and_branch_tables.sql`.
- [ ] Tạo `gym_branches`, `user_accounts`, role/permission và bảng liên kết.
- [ ] UUID là khóa chính.
- [ ] `normalized_phone` unique.
- [ ] Thêm created/updated timestamps và status cần thiết.
- [ ] Cấu hình `ddl-auto=validate`.
- [ ] Kiểm tra migration chạy sạch từ database rỗng.
- [ ] Kiểm tra migration chạy lại không lỗi.

Done khi: database rỗng được dựng hoàn toàn bằng Flyway.

## CFG-04 — Typed configuration properties

Phụ thuộc: CFG-01.

- [ ] Tạo `JwtProperties`.
- [ ] Tạo `OtpProperties`.
- [ ] Tạo `BookingProperties`.
- [ ] Tạo `SchedulerProperties`.
- [ ] Tạo `CorsProperties`.
- [ ] Dùng `@ConfigurationProperties` + validation khi start.
- [ ] Không để secret production trong repository.
- [ ] Viết test cho cấu hình thiếu/sai.

Done khi: JWT, OTP, booking, scheduler và CORS đọc từ env và fail-fast khi sai.

## SEC-01 — Spring Security foundation

Phụ thuộc: CFG-04.

- [x] Tạo SecurityFilterChain stateless ban đầu.
- [x] Cho phép public health endpoint.
- [ ] Chốt danh sách public endpoint: OTP request/verify, refresh và health.
- [ ] Cấu hình CORS theo origin từng môi trường.
- [ ] Chốt phương án CSRF theo cách lưu refresh token.
- [ ] Tạo authentication entry point và access denied handler.
- [ ] Viết test public/private endpoint.

Done khi: endpoint public/private đúng và có security test.

## API-01 — DTO, validation và lỗi chuẩn

Phụ thuộc: CFG-01.

- [ ] Tạo request/response DTO; không trả JPA Entity.
- [ ] Tạo `ApiError` gồm timestamp, status, code, message, fieldErrors, path, requestId.
- [ ] Tạo `GlobalExceptionHandler`.
- [ ] Chuẩn hóa phone trước validation/unique.
- [ ] Giới hạn `pageSize <= 100`.
- [ ] Dùng `long` cho VND và `BigDecimal` cho số đo.
- [ ] Không nhận các field do Backend quản lý.
- [ ] Viết test validation và error format.

Done khi: mọi lỗi API có format thống nhất và requestId.

## OPS-01 — Logging và Audit foundation

Phụ thuộc: API-01.

- [ ] Tạo requestId filter; nhận `X-Request-ID` hoặc tự sinh.
- [ ] Log method, path, status, duration và errorCode.
- [ ] Mask OTP, token, phone, health note và payment reference.
- [ ] Tạo `AuditLog` append-only.
- [ ] Không tạo API update/delete AuditLog.
- [ ] Audit lưu actor, branch, action, target, before/after, reason và thời gian.
- [ ] Viết test masking và audit append-only.

Done khi: log có requestId, dữ liệu nhạy cảm bị che và AuditLog bất biến.

## CI-01 — Pipeline kiểm thử

Phụ thuộc: CFG-03.

- [ ] Chạy compile và unit test.
- [ ] Chạy integration test bằng PostgreSQL Testcontainers.
- [ ] Kiểm tra Flyway trên database rỗng.
- [ ] Chạy security/authorization test.
- [ ] Fail pipeline khi test hoặc migration lỗi.

Done khi: build, unit, integration, migration và security test chạy tự động.

---

# MILESTONE 1 — KHÁCH, THANH TOÁN, GÓI VÀ OTP

## T04 — Seed chi nhánh mặc định và Admin chủ (P0)

Phụ thuộc: CFG-03.

- [ ] Seed một `GymBranch` mặc định.
- [ ] Seed tài khoản Admin chủ chỉ ở dev/test.
- [ ] Seed role ADMIN và permission nền tảng.
- [ ] Không seed secret production.
- [ ] Audit thao tác tạo Admin/branch khi chạy ngoài seed.

Done khi: Admin dev đăng nhập được và có đúng branch scope.

## T05 — Auth OTP, JWT và session (P0)

Phụ thuộc: CFG-03, SEC-01.

- [ ] Chỉ phone đã được Admin tạo mới được yêu cầu OTP.
- [ ] OTP 6 số, TTL 5 phút, resend 60 giây, tối đa 5 lần sai.
- [ ] Rate limit theo phone + IP/device; OTP chỉ lưu hash.
- [ ] Không log OTP; challenge consumed ngay sau verify.
- [ ] Access token 15–30 phút; refresh token 7–30 ngày.
- [ ] Refresh token được hash, gắn thiết bị và xoay vòng.
- [ ] Phát hiện reuse; logout thiết bị hiện tại và tất cả thiết bị.
- [ ] JWT kiểm tra signature, issuer, expiry, session và account status.
- [ ] Làm `/auth/otp/request`, `/auth/otp/verify`, `/auth/refresh`, `/auth/logout`, `/me`.
- [ ] Unit + integration + security test.

Done khi: USER/PT/ADMIN đăng nhập OTP, refresh và logout đúng chính sách.

## T06 — RBAC và branch scope (P0)

Phụ thuộc: T05.

- [ ] Chỉ dùng role USER, PT, ADMIN.
- [ ] Tạo permission: `MANAGE_BRANCHES`, `MANAGE_ADMINS`, `VIEW_ALL_BRANCHES`.
- [ ] Tạo `AdminBranchAccess`.
- [ ] Kiểm tra role + ownership + permission + branch scope ở service/repository.
- [ ] Không tin `branchId` client gửi.
- [ ] USER chỉ xem mình; PT chỉ xem lớp được phân; Admin chỉ xem branch được cấp.
- [ ] Viết integration test truy cập chéo user/branch.

Done khi: không thể đọc hoặc sửa dữ liệu ngoài quyền bằng cách đổi ID/branchId.

## T07 — Customer (P0)

Phụ thuộc: T05, T06.

- [ ] Tạo Customer và health profile.
- [ ] Chuẩn hóa/unique số điện thoại.
- [ ] Admin tạo, tìm kiếm và cập nhật khách.
- [ ] Không cho USER tự tạo tài khoản.
- [ ] Soft delete/status thay vì xóa cứng.
- [ ] API: `POST /customers`, `GET/PATCH /customers/{id}`.
- [ ] Audit create/update/status.
- [ ] Unit + integration + authorization test.

Done khi: Admin tạo/tìm/sửa khách; phone trùng bị chặn.

## T08 — Package catalog (P0)

Phụ thuộc: CFG-03.

- [ ] Tạo danh mục gói cấu hình được.
- [ ] Gói 1:5: 2.600.000 VND, capacity 5.
- [ ] Gói 1:2: 3.600.000 VND, capacity 2.
- [ ] Gói 1:1: 5.600.000 VND, capacity 1.
- [ ] Mặc định 12 buổi nhưng code luôn dùng `totalSessions`.
- [ ] Không gán PT cố định theo khách/gói.
- [ ] API xem/chọn package catalog.
- [ ] Test giá, capacity và totalSessions.

Done khi: Admin chọn được một trong ba loại gói mà không hard-code nghiệp vụ ở FE.

## T09 — Tạo gói, Payment, số đo và mục tiêu (P0)

Phụ thuộc: T07, T08.

- [ ] Một transaction tạo CustomerPackage + Payment + INITIAL Measurement + Goal.
- [ ] Payment dùng long VND, phương thức CASH/BANK_TRANSFER.
- [ ] Gói chỉ ACTIVE khi đã thu đủ và có số đo đầu.
- [ ] Một khách chỉ có một gói hiện hành.
- [ ] Idempotency-Key cho tạo gói/payment.
- [ ] Rollback toàn bộ khi bất kỳ bước nào lỗi.
- [ ] API `POST /customers/{id}/packages`.
- [ ] API `GET /customers/{id}/packages`.
- [ ] Audit payment và package.
- [ ] Integration + idempotency + rollback test.

Done khi: Admin tạo khách → thu tiền → kích hoạt gói; khách đăng nhập OTP được.

---

# MILESTONE 2 — LỊCH TUẦN, NHU CẦU VÀ PHÂN PT

## T10 — Coach, employment type, ca và nghỉ (P1)

Phụ thuộc: T06.

- [ ] Tạo Coach liên kết UserAccount.
- [ ] Hỗ trợ FULL_TIME và PART_TIME.
- [ ] Tạo availability/shift/leave theo time range và branch.
- [ ] Chặn PT có hai ca/lớp trùng giờ.
- [ ] Admin quản lý PT; PT xem hồ sơ/lịch của mình.
- [ ] Test branch scope và overlap.

Done khi: hệ thống xác định PT nào khả dụng ở từng khung giờ.

## T11 — USER gửi nhu cầu theo khung giờ (P1)

Phụ thuộc: T09.

- [ ] Chỉ package ACTIVE, còn buổi mới được booking.
- [ ] Chỉ nhận trong `CUSTOMER_BOOKING_OPEN`.
- [ ] Kiểm tra không trùng lịch cá nhân.
- [ ] Khóa khi còn dưới 60 phút.
- [ ] Tách nhu cầu theo branch + ngày + giờ + package type.
- [ ] Booking ban đầu ở REGISTERED.
- [ ] USER không thấy dữ liệu loại gói khác.
- [ ] Test invariant, transition và authorization.

Done khi: USER gửi nhu cầu hợp lệ theo đúng loại gói hiện hành.

## T12 — Tính nhu cầu, lớp và PT cần (P1)

Phụ thuộc: T10, T11.

- [ ] Gom booking theo branch/date/time/packageType.
- [ ] Tính `classCount = ceil(bookingCount / capacity)`.
- [ ] Cùng giờ được mở nhiều ClassSession cùng loại gói.
- [ ] 1:1, 1:2, 1:5 trong cùng giờ xử lý độc lập.
- [ ] Trả số khách, số lớp, số PT cần, số chỗ dự kiến và thiếu PT.
- [ ] Test các mốc 0/1/2/5/6/8/10 khách.

Done khi: Admin thấy đúng nhu cầu và số PT cần cho mỗi nhóm.

## T25 — Chu kỳ ScheduleWeek (P1)

Phụ thuộc: T12.

- [ ] `PT_AVAILABILITY_OPEN`: Thứ Hai 00:00 → Thứ Năm 22:00.
- [ ] `CUSTOMER_BOOKING_OPEN`: Thứ Sáu 00:00 → Chủ nhật 18:00.
- [ ] `SCHEDULING`: Chủ nhật 18:00 → publish.
- [ ] `PUBLISHED`: trước 22:00 Chủ nhật.
- [ ] `IN_PROGRESS`: từ 00:00 Thứ Hai.
- [ ] `COMPLETED`: sau khi tuần kết thúc.
- [ ] Tính theo `Asia/Ho_Chi_Minh`.
- [ ] Transition/job idempotent.
- [ ] Test ranh giới thời gian và DST-independent.

Done khi: trạng thái tuần tự chuyển đúng ở mọi mốc.

## T26 — PT gửi lịch rảnh tuần sau (P1)

Phụ thuộc: T25.

- [ ] PT gửi/sửa availability từ T2 00:00 đến T5 22:00.
- [ ] Sau hạn chỉ Admin sửa thay và bắt buộc lý do.
- [ ] PT không gửi được xem là không khả dụng.
- [ ] Chặn overlap.
- [ ] API POST/PATCH `/coach-availabilities`.
- [ ] Audit chỉnh sửa sau hạn.

Done khi: PT chỉ sửa trong cửa sổ hợp lệ; Admin override có audit.

## T13 — Scheduling, phân PT và publish (P1)

Phụ thuộc: T10, T11, T12, T25, T26.

- [ ] Admin mở đúng số ClassSession.
- [ ] Mỗi ClassSession chỉ có một PT.
- [ ] PT của ca phụ trách khách trong ca; không gán cố định theo khách.
- [ ] Chặn PT trùng lớp/trùng giờ.
- [ ] Phân booking vào lớp đúng package type/capacity.
- [ ] Publish chỉ khi mọi lớp có PT và không xung đột.
- [ ] Idempotency-Key cho publish.
- [ ] Ghi OutboxEvent thông báo trong cùng transaction.
- [ ] API assign và publish.
- [ ] Concurrency + rollback + audit test.

Done khi: USER/PT thấy lịch chính thức và mọi lớp có PT hợp lệ.

## T14 — API danh sách khung giờ USER (P1)

Phụ thuộc: T11, T13.

- [ ] Hai tab `current` và `next`.
- [ ] Trước publish: “Đang nhận đăng ký” / “Bạn đã đăng ký”.
- [ ] Sau publish: “Còn N chỗ” / “Đã đủ chỗ”.
- [ ] Dưới 60 phút: “Đã khóa đăng ký”.
- [ ] Không lộ số khách/lớp của package type khác.
- [ ] API `/me/schedule?week=current|next`.
- [ ] Contract test cho Mobile.

Done khi: app hiển thị đúng trạng thái chỉ cho gói hiện hành.

## T15 — Đăng ký bổ sung và hủy (P1)

Phụ thuộc: T14.

- [ ] Sau publish chỉ đăng ký khi tổng capacity đúng package type còn chỗ.
- [ ] Lock hoặc `SELECT FOR UPDATE` khi tranh chỗ cuối.
- [ ] Hủy hợp lệ trước 60 phút và trả chỗ ngay.
- [ ] Không dùng waitlist ở v1.
- [ ] API cancel booking.
- [ ] Test hai khách tranh chỗ cuối.

Done khi: không vượt capacity và chỗ hủy hiển thị lại ngay.

## T27 — Hai tab tuần và tự chuyển tuần (P1)

Phụ thuộc: T25.

- [ ] API `/schedule-weeks/current`.
- [ ] Backend tính current/next theo ngày hiện tại.
- [ ] 00:00 Thứ Hai: next cũ thành current.
- [ ] Tuần vừa qua thành COMPLETED.
- [ ] Tạo next week mới nếu chưa tồn tại.
- [ ] Không di chuyển booking giữa bảng.

Done khi: client luôn nhận đúng tuần hiện tại và tuần sau.

## T28 — Đổi lịch nguyên tử (P1)

Phụ thuộc: T14.

- [ ] Giữ/lock chỗ mới trước.
- [ ] Chỉ hủy booking cũ sau khi giữ chỗ mới thành công.
- [ ] Kiểm tra 60 phút cho lịch cũ và mới.
- [ ] Kiểm tra package, trùng giờ, ngày và capacity.
- [ ] Idempotency-Key cho reschedule.
- [ ] Audit before/after.
- [ ] Test thất bại không làm mất booking cũ.

Done khi: đổi lịch atomic và không mất lịch cũ khi lỗi.

## T29 — Giới hạn một buổi hoàn thành mỗi ngày (P1)

Phụ thuộc: T13.

- [ ] Chặn booking thứ hai khi có REGISTERED/ASSIGNED cùng ngày.
- [ ] CHECKED_IN/COMPLETED chặn mọi đăng ký thêm trong ngày.
- [ ] CANCELLED hoặc NO_SHOW cho đăng ký lại nếu còn chỗ và trên 60 phút.
- [ ] Test theo múi giờ Việt Nam.

Done khi: một USER chỉ hoàn thành tối đa một buổi/ngày.

---

# MILESTONE 3 — ĐIỂM DANH, CHỐT LỚP VÀ NHẮC LỊCH

## T16 — Điểm danh (P1)

Phụ thuộc: T13.

- [ ] PT chỉ thao tác lớp được phân.
- [ ] Booking chuyển CHECKED_IN hoặc NO_SHOW.
- [ ] NO_SHOW không trừ buổi.
- [ ] Mọi booking phải được xử lý trước khi đóng lớp.
- [ ] Audit check-in/no-show.
- [ ] Authorization + transition test.

Done khi: PT điểm danh đúng lớp và không sửa dữ liệu ngoài quyền.

## T17 — Chốt và mở lại lớp (P1)

Phụ thuộc: T16.

- [ ] Close chỉ chuyển CHECKED_IN → COMPLETED.
- [ ] Trừ đúng một buổi qua session ledger.
- [ ] NO_SHOW không cộng/trừ buổi.
- [ ] Idempotency-Key chống close hai lần.
- [ ] Khi đủ `totalSessions`, package → AWAITING_ASSESSMENT.
- [ ] Admin reopen bắt buộc lý do.
- [ ] Reopen rollback tiến độ trong transaction.
- [ ] Audit snapshot before/after.
- [ ] Concurrency + idempotency + rollback test.

Done khi: chỉ CHECKED_IN bị trừ một lần và reopen khôi phục chính xác.

## T18 — Nhắc lịch trước 2 giờ (P1)

Phụ thuộc: T13, OPS-02, OPS-03.

- [ ] Tạo OutboxEvent cho USER và PT.
- [ ] Worker gửi trước lớp 120 phút.
- [ ] Retry có giới hạn; không gửi trùng.
- [ ] Lưu SENT/FAILED.
- [ ] Không gọi nhà cung cấp notification trong transaction chính.

Done khi: USER/PT nhận nhắc đúng giờ và job chạy lại không gửi trùng.

## OPS-02 — Scheduler và ShedLock

Phụ thuộc: CFG-03.

- [ ] Thêm ShedLock với PostgreSQL.
- [ ] Tất cả cron dùng `Asia/Ho_Chi_Minh`.
- [ ] Job idempotent.
- [ ] Job chuyển tuần, reminder và cảnh báo Admin.
- [ ] Test nhiều instance chỉ một job chạy.

Done khi: scheduler không chạy trùng và đúng timezone.

## OPS-03 — Outbox notification

Phụ thuộc: CFG-03.

- [ ] Tạo bảng/entity OutboxEvent.
- [ ] Event được ghi cùng transaction nghiệp vụ.
- [ ] Worker claim event an toàn.
- [ ] Retry có backoff và giới hạn.
- [ ] Idempotency chống gửi trùng.
- [ ] Adapter FCM/SMS tách khỏi domain.

Done khi: transaction thành công thì event không mất; retry không gửi trùng.

## T30 — Job và cảnh báo lịch (P2)

Phụ thuộc: T25, OPS-02, OPS-03.

- [ ] Cảnh báo Admin 20:00 Chủ nhật nếu chưa publish.
- [ ] Cảnh báo lại 21:30 Chủ nhật nếu chưa publish.
- [ ] Chuyển tuần 00:00 Thứ Hai.
- [ ] Không tạo tuần/thông báo trùng.

Done khi: deadline publish được giám sát tự động.

---

# MILESTONE 4 — ĐÁNH GIÁ, MUA TIẾP, BÁO CÁO VÀ CHI NHÁNH

## T19 — Final Assessment (P2)

Phụ thuộc: T17.

- [ ] Package đủ buổi chuyển AWAITING_ASSESSMENT và khóa booking.
- [ ] PT buổi cuối hoặc PT được Admin chỉ định nhập số đo cuối.
- [ ] Chỉ ghi nhận xét/đánh giá ở cuối gói; không cần ghi chú từng buổi.
- [ ] Backend tính chênh lệch số đo đầu/cuối.
- [ ] PT submit; Admin approve/reject.
- [ ] Approve → package COMPLETED.
- [ ] `assessment.package_id` unique.
- [ ] Test state transition và authorization.

Done khi: gói hoàn tất đúng sau đủ buổi và assessment được duyệt.

## T20 — Mua gói tiếp (P2)

Phụ thuộc: T19.

- [ ] Tạo package/payment/measurement/goal mới.
- [ ] Gói mới bắt đầu 0/totalSessions.
- [ ] Giữ nguyên lịch sử gói cũ.
- [ ] Chỉ một gói hiện hành.
- [ ] Idempotency + rollback test.

Done khi: khách mua tiếp mà không làm mất lịch sử cũ.

## T21 — Báo cáo (P2)

Phụ thuộc: T09, T17.

- [ ] Doanh thu: tổng thu, gói mới, cash/bank transfer.
- [ ] Vận hành: lớp mở/chốt, công suất, check-in, no-show, hủy.
- [ ] PT: số lớp, số khách, tải/ngày.
- [ ] Gói: ACTIVE/PAUSED/AWAITING_ASSESSMENT/COMPLETED.
- [ ] Khách: mới, mua lại, hoàn tất, số NO_SHOW.
- [ ] Bộ lọc ngày/tuần/tháng/branch/PT/package type.
- [ ] Drill-down về dữ liệu nguồn.
- [ ] Đối soát doanh thu với Payment và tiến độ với ledger.

Done khi: báo cáo khớp dữ liệu nghiệp vụ và drill-down được.

## T22 — Admin đa chi nhánh (P2)

Phụ thuộc: T06.

- [ ] Admin có `MANAGE_BRANCHES` tạo branch.
- [ ] Admin có `MANAGE_ADMINS` tạo Admin mới.
- [ ] Gán AdminBranchAccess.
- [ ] `VIEW_ALL_BRANCHES` mới xem nhiều branch.
- [ ] Không tự cấp quyền vượt quyền hiện có.
- [ ] Audit branch/admin/permission.
- [ ] Integration test cross-branch.

Done khi: Admin chi nhánh chỉ thấy dữ liệu được cấp.

---

# RELEASE V1 — TEST, VẬN HÀNH VÀ STAGING

## T23 — Test và hardening (P2)

Phụ thuộc: T01–T22, T25–T30.

- [ ] Unit: state transition, capacity, 60 phút, NO_SHOW.
- [ ] Integration: JPA/PostgreSQL, Flyway, transaction, rollback, idempotency.
- [ ] Authorization: role, permission, ownership, branch.
- [ ] E2E: tạo khách → payment → package → OTP → booking → publish → check-in → close → assessment.
- [ ] Concurrency: tranh chỗ cuối, close hai lần, reschedule.
- [ ] Contract: Mobile USER, Mobile PT, Admin Web.
- [ ] Security scan và dependency update review.

Done khi: CI xanh và lỗi nghiệp vụ được chuẩn hóa.

## OPS-04 — Actuator và monitoring

Phụ thuộc: CFG-01.

- [x] Expose health/info ban đầu.
- [ ] Bật liveness/readiness.
- [ ] Production không expose env, beans, heapdump, mappings, configprops.
- [ ] Thêm metrics/prometheus khi có hệ thống giám sát.
- [ ] Cảnh báo API 5xx, DB disconnect, scheduler và notification failures.

Done khi: production chỉ expose endpoint an toàn và có health probes.

## DATA-01 — Backup/restore runbook

Phụ thuộc: CFG-02.

- [ ] Backup tự động hằng ngày.
- [ ] Retention 14–30 ngày.
- [ ] Backup ngoài server chính và được mã hóa.
- [ ] Viết quy trình restore.
- [ ] Thực hiện restore test định kỳ.
- [ ] Ghi RPO <= 24 giờ và RTO <= 4 giờ.

Done khi: backup đã được restore thử thành công.

## T24 — Staging và nghiệm thu (P2)

Phụ thuộc: T23.

- [ ] Deploy staging gần giống production.
- [ ] Seed demo có chủ đích.
- [ ] HTTPS, CORS và secret đúng môi trường.
- [ ] Swagger được giới hạn.
- [ ] Chạy backup/restore test.
- [ ] Chạy E2E với Mobile USER, Mobile PT và Admin Web.
- [ ] Lưu biên bản nghiệm thu.

Done khi: chạy trọn flow trên staging bằng cả ba client.

---

# CHECKLIST NGHIỆM THU CUỐI

- [ ] Mobile USER, Mobile PT và Admin Web dùng chung một database qua API.
- [ ] Không còn nghiệp vụ quan trọng chỉ nằm trong frontend.
- [ ] Mutation kiểm tra role, ownership, permission, branch scope, transition và invariant.
- [ ] Payment, tranh chỗ cuối, close/reopen và reschedule an toàn khi request lặp/đồng thời.
- [ ] Nhắc lịch trước 2 giờ; đăng ký/hủy/đổi bị khóa dưới 60 phút.
- [ ] NO_SHOW không trừ buổi; chỉ CHECKED_IN được trừ khi close lớp.
- [ ] USER chỉ hoàn thành tối đa một buổi/ngày.
- [ ] Tuần tự chuyển theo Asia/Ho_Chi_Minh và publish trước 22:00 Chủ nhật.
- [ ] Audit truy vết actor, thời gian, lý do và before/after.
- [ ] Báo cáo doanh thu khớp Payment; tiến độ khớp COMPLETED/ledger.
- [ ] Có migration, seed, health, log, backup, staging và CI.

## Lệnh kiểm tra chuẩn

```bash
./mvnw clean verify
docker compose config
docker compose up -d postgres
docker compose ps
./mvnw spring-boot:run
curl http://localhost:8080/actuator/health
```
