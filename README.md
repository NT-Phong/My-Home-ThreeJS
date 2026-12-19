# PHONG HOUSE

Không gian làm việc 3D cho tầng trệt nhà hiện trạng. Phác thảo, ảnh nội bộ, mô hình và ghi chú ở trên thiết bị. Trình duyệt dùng WebGL 2. Dự án chạy được bằng Python và mã Three.js r184 có sẵn trong repo.

## Chạy

```powershell
npm.cmd run build
npm.cmd start
```

Mở [website](http://127.0.0.1:4173/) hoặc [nhà mẫu hư cấu](http://127.0.0.1:4173/?sample). Khi đang phát triển, có thể chạy `python -m http.server 4173 --bind 127.0.0.1` từ thư mục gốc để đọc trực tiếp tệp nguồn. Giữ cổng phục vụ nội bộ vì thư mục chứa ảnh nhà và bản vẽ riêng.

## Sử dụng

- **Không gian** mở danh sách khu vực và sơ đồ tầng. Có thể tìm theo tên có dấu hoặc không dấu, rồi nhấn Enter để mở kết quả đầu tiên.
- **Bảng công cụ** hiển thị các điều khiển theo chế độ đang dùng. Trên desktop có thể thu gọn từng bảng để mở rộng khung 3D. Trên màn hình hẹp, hai bảng mở dạng trượt và đóng bằng nút đóng hoặc phím Esc.
- **Khám phá** để xoay, cắt lớp, xem theo hướng, chọn phòng và xem ảnh đối chiếu.
- **Kiểm tra** để chọn cấu kiện, đọc nguồn và số đo, ghi chú khảo sát, đo hai điểm 3D hoặc cắt theo trục.
- **Bản vẽ** để xem mặt bằng, xuất SVG, bảng diện tích phòng CSV và mở hộp thoại in của trình duyệt để lưu PDF.
- **Mô phỏng** để đi trên tầng trệt ở góc thứ nhất hoặc thứ ba. WASD để di chuyển, Shift để chạy, kéo để nhìn. Nhấp đúp viewport ở góc thứ nhất để khóa chuột nếu trình duyệt hỗ trợ. Dùng minimap để đổi điểm xuất phát. Có mô phỏng đóng/mở cánh cửa phòng ngủ theo điểm bản lề ước lượng.
- **Cải tạo** để thử vị trí tủ phòng khách trong một phương án lưu riêng, hoàn tác và so sánh với hiện trạng ở cùng góc nhìn.
- **Dự án** để lưu góc nhìn, xuất GLB hình học, PNG viewport và sao lưu hoặc nhập lại JSON của dự án. Bản ghi mới từ sao lưu được nhập gộp theo ID. Tệp JSON ngôi nhà là dữ liệu trong `data`, còn tệp sao lưu chứa phương án, ghi chú và góc nhìn.

## Kiểm tra

```powershell
npm.cmd test
npm.cmd run build
python -m http.server 4174 --bind 127.0.0.1 --directory dist
```

Mở terminal khác, chạy `node tests/browser.cjs` với Chrome và Playwright có sẵn. Có thể dùng `PLAYWRIGHT_MODULE` để trỏ tới gói Playwright đã cài, `PHONG_HOUSE_TEST_URL` để đổi URL và `PHONG_HOUSE_TEST_OUTPUT` để lưu ảnh QA.

[Kiến trúc, nguồn tham khảo và quyết định](docs/architecture.md) · [Cách bổ sung dữ liệu thực địa](docs/house-data.md) · [Checkpoint, hiệu năng và giới hạn](docs/status.md)
