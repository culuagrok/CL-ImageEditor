# CL Image Editor

App web (PWA) ghép và cắt ảnh. Ảnh được xử lý ngay trên trình duyệt, không có backend.

Dùng thử: https://culuagrok.github.io/CL-ImageEditor/

Lệnh:

    npm install
    npm run dev       # chạy thử
    npm test          # test phần hình học
    npm run check     # kiểm tra kiểu
    npm run build     # tạo bản phát hành trong dist/
    npm run preview   # chạy bản phát hành (có service worker, dùng được offline)

Cấu trúc:

- src/lib/geometry.ts: tính toán crop, bỏ dải, xoay, xếp ảnh, tách file (thuần, có test)
- src/lib/image.ts: giải mã, vẽ và xuất ảnh bằng Canvas
- src/lib/store.svelte.ts, db.ts: danh sách ảnh, lưu tạm vào IndexedDB
- src/lib/i18n.svelte.ts: chữ giao diện (mặc định English, có Tiếng Việt), thêm ngôn ngữ ở đây
- src/lib/templates.svelte.ts: mẫu cắt đã lưu (localStorage)
- src/components/: giao diện
- public/share-target-sw.js: nhận ảnh từ menu Chia sẻ của Android

Mỗi lần push lên main, GitHub Actions tự chạy test, build và deploy lên GitHub Pages.

Giấy phép: [MIT](LICENSE)
