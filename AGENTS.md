---
description: Quy trình kiểm thử & hoàn thiện chuẩn AAA (3 trụ cột: chơi thật + soi ảnh Chrome, kiểm thử 3D đa trạng thái, đo toán học 3D) cho dự án Vanta Strike.
---

# Vanta Strike — Quy Trình Kiểm Thử & Hoàn Thiện Chuẩn AAA

Mọi chỉnh sửa liên quan đến **animation, tư thế cầm vũ khí, góc nhìn thứ nhất / thứ ba, camera, ngắm bắn, chuyển động, va chạm hoặc hình ảnh 3D** trong dự án này phải áp dụng vòng lặp kiểm thử thực tế cho đến khi cả **số đo 3D** lẫn **ảnh chụp trực quan trên trình duyệt** đều đạt chuẩn:

```text
Đọc mã nguồn game (src/)
        ↓
Chạy game thật trên Chrome (http://127.0.0.1:8180/)
        ↓
Điều khiển bàn phím/chuột (WASD, Shift, C, Z, Y, E, R, Chuột trái/phải, đổi súng)
        ↓
Chụp ảnh từng trạng thái & đọc ảnh trực quan (read_file)
        ↓
Đo toán học 3D tự động (Node.js + Three.js / Blender)
        ↓
Chỉnh sửa mã nguồn & build (Set-Location src; npm run build)
        ↓
Chạy lại trên Chrome, chụp ảnh xác minh & lặp lại nếu còn sai lệch
```

## 3 Phương Pháp Kiểm Thử Bắt Buộc (Áp Dụng Theo Tình Huống)

1. **A. Chơi game thực tế trên Chrome & phân tích trực quan**:
   - Dùng Browser Agent mở `http://127.0.0.1:8180/`, vào đúng chế độ cần kiểm tra (ví dụ `HUẤN LUYỆN → 01 BẮN BIA`, hoặc `TRANG BỊ → NHÂN VẬT`).
   - Tự thao tác bàn phím/chuột (đứng yên, di chuyển, ngồi/nằm/trượt, khóa thân `Y`, bắn chuột trái, ngắm chuột phải, đổi vũ khí, chuyển góc nhìn 1 ↔ 3).
   - **Luôn trực tiếp xem ảnh chụp bằng `read_file`** để phát hiện lỗi thực tế (lệch nòng, xuyên tay/giáp, lún chân, lỗi góc camera, lỗi console) chứ không chỉ dựa vào suy đoán mã nguồn.

2. **B. Kiểm thử đa trạng thái / đa góc 3D**:
   - Khi sửa sâu về nhân vật, vũ khí hoặc animation, kiểm tra đồng thời nhiều trạng thái (đứng/ngồi/nằm/trượt/chạy × Nam/Nữ × các loại súng & kiếm × góc nhìn 1 & 3) và nhiều góc camera để bắt lỗi khó thấy khi chơi thường.

3. **C. Kiểm thử toán học 3D tự động (Node.js + Three.js / Blender)**:
   - Đo trực tiếp bằng script trên nhiều khung hình: khoảng cách cổ tay ↔ tay cầm súng, góc đồng phương nòng súng ↔ mục tiêu, độ cao bàn chân ↔ mặt sàn (tránh lún đất), biên độ góc xoay từng khớp xương, lỗi console/network.

## Kiến Trúc & Quy Ước Quan Trọng Của Dự Án

- **Build**: Sau mọi thay đổi trong `src/`, luôn chạy `Set-Location d:\test1\vanta-strike\src; npm run build` để cập nhật `index.html`, `LAN.cjs` và `Models/male/pack.js`.
- **Hiển thị góc nhìn thứ nhất**: Vũ khí đang cầm ở góc nhìn thứ nhất được vẽ trực tiếp từ tay/súng thật của `avatar` qua `renderArms(avatar)` → `frameWeapon(b)` trong `src/game.js` (không phải `hands` cũ của `overlay`, ngoại trừ tay không / leo trèo).
- **Tài nguyên FBX/GLB**: Luôn copy lưu vào trong dự án (`Models/male/`, `Models/female/`, `Models/weapons/`), đóng gói animation vào `Models/male/pack.js` qua `src/build.cjs`, không bao giờ trỏ trực tiếp tới thư mục `Downloads`.
- **Phản hồi người dùng**: Trả lời ngắn gọn bằng tiếng Việt, đính kèm đường dẫn file dạng `file://`, và nhắc người dùng bấm `Ctrl + F5` khi cần tải lại bản build mới.
