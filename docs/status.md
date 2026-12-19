# Checkpoint PHONG HOUSE

## Trạng thái triển khai

| Phase | Trạng thái | Phạm vi checkpoint |
|---|---|---|
| 0 · Discovery & Foundation | Đã triển khai và kiểm tra | Dữ liệu hiện trạng tách khỏi nhà mẫu, schema v1, nguồn thông tin, trục và đơn vị, kiến trúc và hướng dẫn dữ liệu. |
| 1 · Core House Model | Đã triển khai cho tầng trệt | 3D tham số theo kích thước cấu kiện, orbit và góc nhìn cố định, các lớp, chọn cấu kiện, mặt bằng 2D. Trần là phần nhìn thấy từ trong nhà. |
| 2 · Interactive House Explorer | Một phần | First-person, third-person, đổi điểm xuất phát, minimap, va chạm hộp bao, cửa phòng ngủ, lưu và khôi phục góc nhìn. |
| 3 · Technical Workspace | Một phần | Inspector theo ID, ghi chú khảo sát, đo hai điểm và bắt đỉnh, clipping X/Y/Z, khung lưới, xuyên lớp, lớp thiết bị điện/nước/đèn nhìn thấy, mặt bằng SVG, in, thống kê diện tích và CSV. |
| 4 · Renovation | Một phần | Đặt tên và lưu phương án, dịch tủ, hoàn tác/làm lại trong phiên, hiện trạng/phương án chung camera, nhập gộp sao lưu JSON. |
| 5 · Advanced Simulation | Một phần | Điều chỉnh tầm mắt, nhân vật theo tỷ lệ, chuyển ngày/đêm minh họa. |
| 6 · UX & Optimization | Một phần | Responsive, điều khiển chạm, render khi thay đổi, gom hình học, chất lượng thấp/cân bằng/cao, ảnh tư liệu tải khi cần. |
| 7 · Production Readiness | Một phần | Build bản tĩnh, kiểm thử Node, luồng tự động Chrome và ảnh QA. Chạy trên localhost. |

## Đầu vào và giới hạn

- **Cần dữ liệu nhà thực tế:** mặt tiền chi tiết, mái ngoài, vệ sinh phía sau, hướng Bắc, các kích thước chưa đo và vị trí kết thúc thang. Chưa dựng tầng trên. Nhân vật chỉ đi ở cốt tầng trệt và thang đang được dùng làm vật cản.
- **Cần người có chuyên môn đánh giá:** chịu lực, hệ móng, cột/dầm, nguy cơ nứt hoặc thấm, phá tường và nâng tầng. Ghi chú khảo sát là dữ liệu người dùng nhập.
- **Chưa triển khai:** nhiều tầng thực, mặt đứng/mặt cắt SVG, exploded view, editor tường gia chủ, so sánh chia đôi/overlay, bố trí nhiều người, ngồi/nằm/nấu, mô phỏng thời tiết, luồng gió, IFC/DXF, nhập hoặc phân tích PDF vector/scan. Chế độ thiết bị chỉ tô màu các đầu chờ và thiết bị nhìn thấy trong ảnh. Góc ngày/đêm không tính thiên văn.
- Va chạm dùng hộp bao theo tầng. Cửa phòng ngủ là cánh duy nhất có bản lề mô phỏng. Trục quay là ước lượng. Nhân vật góc thứ ba dùng mô hình hình học đơn giản có nhịp chân đi/chạy.
- Tệp GLB từ ứng dụng có hình học và màu/vật liệu cơ sở, còn họa tiết trình bày của viewer nằm trong website. Trạng thái cửa khi đi bộ là tạm thời. In/PDF qua hộp thoại trình duyệt. Sao lưu lưu kèm dự án hiện trạng theo ID; nhập tệp nhà thành một dự án khác chưa có UI.
- Phiên bản này sử dụng JavaScript ES modules và khai báo kiểu domain. Chưa di chuyển giao diện sang React/Vite. Build chỉ đóng gói file tĩnh, không cần cài thêm dependency runtime.

## Hiệu năng

Bài đo dùng Chrome headless với SwiftShader ở viewport 1440 × 960, bản tĩnh từ localhost. Ở góc mặc định sau khi thêm cửa động, bộ đếm đọc **81 draw calls và 9.802 tam giác**. First frame quan sát khoảng 2,7–4,0 giây, gồm thời gian trình duyệt tải trang, chuẩn bị cảnh và thực thi bài kiểm thử. Dữ liệu nhà gồm 804 phần hình học và khoảng 354 kB JSON chưa nén. Bộ xem dùng vật liệu và hình học chia sẻ, mesh gộp theo lớp, ảnh tải theo yêu cầu và bản đồ bóng chỉ cập nhật khi lớp hoặc hình học thay đổi. Bài kiểm tra canvas đứng yên xác nhận số frame giữ nguyên qua các nhịp RAF được kiểm tra. Chưa đo FPS ổn định, bộ nhớ nhiều giờ, WebKit, Firefox, GPU tích hợp hay thiết bị thật nên chưa xác nhận chuẩn 30/60 FPS.

## Kiểm tra checkpoint

- `npm.cmd test`: 6 bài gồm kiểm tra dữ liệu hiện trạng và mẫu, dữ liệu sai, đo 3D, phương án bất biến, va chạm và vùng cánh cửa.
- `npm.cmd run build`: đóng gói bản tĩnh và tạo GLB từ dữ liệu chuẩn.
- Chrome: tải mô hình thật và mẫu, preset/chất lượng/lớp, kiểm tra cấu kiện, ghi chú, đo, cắt, bản vẽ, di chuyển, minimap, cửa, hoàn tác/làm lại, xem trước/sau, tải lại và bố cục 390 px. Kiểm tra nội dung tải xuống cho SVG, CSV, PNG, GLB và JSON. Hộp thoại in đã được tích hợp qua trình duyệt, chưa xác minh tệp PDF qua máy in hệ thống.
- Bố cục workspace: kiểm tra thu gọn độc lập hai bảng desktop, tìm khu vực không dấu, chọn từ sơ đồ tầng, chuyển Tác vụ/Hiển thị, bảng trượt, phím Esc và giới hạn ngang của trình duyệt ở 390 px và 320 px.
