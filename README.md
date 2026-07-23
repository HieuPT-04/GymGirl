# Gym Girl Be

Backend Spring Boot cho hệ thống quản lý phòng gym nữ.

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
cp .env.example .env
docker compose up -d postgres
./mvnw spring-boot:run
```

Health check:

```bash
curl http://localhost:8080/actuator/health
```

## Dữ liệu seed môi trường dev

Khi chạy profile `dev`, Flyway tạo:

- Chi nhánh mặc định: `DEFAULT`
- Role: `USER`, `PT`, `ADMIN`
- Permission Admin: `MANAGE_BRANCHES`, `MANAGE_ADMINS`, `VIEW_ALL_BRANCHES`
- Số điện thoại Admin dev: `0900000000`

Seed dev được đặt riêng trong `db/dev-migration` và không chạy với profile
`prod`.

## Quy tắc triển khai

- Làm theo thứ tự trong [Task.md](Task.md).
- Không expose JPA Entity trực tiếp qua API.
- Không hard-code 12 buổi; luôn dùng `totalSessions`.
- Tiền dùng số nguyên VND; số đo dùng `BigDecimal`.
- Thời gian lưu UTC, nghiệp vụ lịch dùng `Asia/Ho_Chi_Minh`.
- Mọi mutation nhạy cảm phải có transaction, authorization và AuditLog.
