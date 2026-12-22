# Website Khu đô thị SALA

[Preview desktop 1440 × 720 trên Vercel](https://vercel-site-xi-sandy.vercel.app/preview.html)

## Chạy bản preview local

Yêu cầu Node.js 22.13 trở lên và npm.

```sh
npm ci
npm run build:vercel
npx vite preview --config vite.vercel.config.ts --host 127.0.0.1 --port 4180
```

Mở [preview 1440 × 720](http://127.0.0.1:4180/preview.html). Bản build nằm trong `outputs/vercel-site`. Vercel dùng lệnh build và thư mục đầu ra trong `vercel.json`.

## Mã nguồn

- `app/` chứa các section, trạng thái và chuyển động của trang.
- `public/assets/` chứa ảnh, font và TVC. `public/masterplan/` chứa bản đồ tương tác nhúng.
- `public/preview.html` giữ viewport desktop ở 1440 × 720 và thu nhỏ khung theo cửa sổ.
- `vercel-client.tsx` là điểm vào của bản build Vercel.

Form đăng ký hiện là giao diện demo, chưa gửi dữ liệu. Dropdown dự án đã có ba lựa chọn, hiện cùng hiển thị năm dự án căn hộ do chưa có dữ liệu phân loại đã chốt.
