# Women Gym Admin Web

Frontend prototype được triển khai theo `Dac-ta-Web-Admin-Women-Gym.docx`.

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
npm install
npm run dev
```

Mở `http://localhost:4174`.

## Kiểm tra

```bash
npm run build
npm test
```

## Cấu trúc chính

- `src/app`: layout quản trị
- `src/components/ui`: component dùng chung
- `src/mocks`: dữ liệu prototype
- `src/pages`: màn hình theo nghiệp vụ
- `src/store`: state và action xuyên màn hình
- `src/types`: hợp đồng dữ liệu frontend
- `src/utils`: quy tắc xếp lịch có test

`AdminStore` tải và cập nhật dữ liệu qua Spring Boot API; không sử dụng mock
fallback cho các nghiệp vụ đã kết nối.
