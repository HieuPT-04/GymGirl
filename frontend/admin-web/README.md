# Women Gym Admin Web

Ứng dụng quản trị Women Gym, dùng dữ liệu thật từ Spring Boot Backend trong
cùng monorepo.

## Công nghệ

- React 19 + TypeScript + Vite
- Tailwind CSS 4
- React Router 7
- Radix UI, Lucide, Motion, Sonner
- React Hook Form + Zod
- Recharts
- Vitest

## Chạy dự án

```bash
npm ci
npm run dev
```

Mở `http://localhost:4174`.

Mặc định ứng dụng gọi `http://localhost:8080`. Khi Backend chạy ở địa chỉ
khác, sao chép `.env.example` thành `.env` và cập nhật `VITE_API_URL`.

## Kiểm tra

```bash
npm run build
npm test
```

## Cấu trúc chính

- `src/app`: layout quản trị
- `src/components/ui`: component dùng chung
- `src/pages`: màn hình theo nghiệp vụ
- `src/services`: xác thực, refresh token và Spring Boot API client
- `src/store`: đồng bộ dữ liệu API và action xuyên màn hình
- `src/types`: hợp đồng dữ liệu frontend
- `src/utils`: quy tắc xếp lịch có test

`AdminStore` không sử dụng mock fallback. Nếu Backend không truy cập được,
ứng dụng hiển thị lỗi đồng bộ và cho phép thử lại thay vì dựng dữ liệu giả.
