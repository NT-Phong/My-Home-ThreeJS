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
- **Khám phá** để xoay, cắt lớp, xem theo hướng, chọn phòng và xem ảnh đối chiếu. **Mặt bằng** ghi chiều dài và chiều ngang phủ bì. **Đi từ cửa** đặt góc nhìn tầm mắt ngay bên trong cửa chính.
- **Kiểm tra** để chọn cấu kiện hoặc chọn cả **Tủ phòng khách**, đọc kích thước tổng, căn góc nhìn và mở ảnh đối chiếu. Có thể mở từng chi tiết, ghi chú, đo hai điểm 3D hoặc cắt theo trục.
- **Bản vẽ** để xem mặt bằng hoặc mặt cắt ngang/dọc tham chiếu. Có thể đổi vị trí cắt và xem đường định vị trên sơ đồ. Từ **Kiểm tra**, chọn trục X hoặc Z rồi bấm **Mở bản vẽ mặt cắt** để chuyển đúng vị trí. Dùng **+**, **−** để đọc chi tiết trên màn hình hẹp hoặc **Vừa khung** để nhìn toàn tờ. Xuất SVG cho tờ đang xem, bảng diện tích phòng CSV hoặc dùng hộp thoại in.
- **Mô phỏng** để đi trên tầng trệt ở góc thứ nhất hoặc theo sau nhân vật low-poly. Ở góc thứ nhất có thể đổi giữa **Góc rộng theo ảnh** và **Góc tự nhiên** tại cùng vị trí đứng. WASD hoặc các nút cảm ứng để di chuyển, Shift để chạy, kéo để nhìn. Nhấp đúp ở góc thứ nhất để khóa chuột nếu trình duyệt hỗ trợ. Minimap đổi điểm xuất phát và nút đặt lại đưa người xem về điểm xuất phát vừa chọn. Có mô phỏng đóng/mở cánh cửa phòng ngủ theo điểm bản lề ước lượng.
- **Cải tạo** để thử vị trí tủ trong một phương án lưu riêng. Bấm **Kéo trên mặt bằng** để kéo trực tiếp, hoặc nhập X, Z và góc xoay. Có bắt lưới 5 cm, kiểm tra va chạm trên các cấu kiện đã mô hình hóa, số đo hở tới biên phòng, hoàn tác và so sánh với hiện trạng.
- **Tầng 2 → Mặt bằng** mở bố trí với bồn hoa ngoài ban công, phòng thờ, ô thang, hai phòng ngủ và WC cuối nhà. Có thể chọn phòng, đọc kích thước ước lượng, đối chiếu ảnh qua nút **Bản vẽ lầu 2** và xuất SVG/GLB. **Hai tầng** cho xem đủ chiều cao và mái. **Thử đi cầu thang** đặt người xem ở chân thang để đi lên lầu và thử các cửa phòng. [Mặt bằng lầu 2 mới](http://127.0.0.1:4173/#lau-2-moi) · [Đối chiếu hiện trạng và phương án](docs/upper-floor-concept.md)
- **Xem ngoại cảnh** trong bảng tầng 2 mở mái hiên, sân lát, lối hông có cây, hàng rào và đất sau. Có thể bật tắt mái hiên để đối chiếu mặt tiền. **Đi từ sân trước** và **Đi lối hông** giúp quan sát bằng góc nhìn đi bộ. Mục **Dự án** xuất GLB cả nhà và ngoại cảnh khi đang ở góc này.
- **Nội thất Việt đề xuất** bật phương án gỗ nâu, mây đan, gốm men và vải chàm ở cả hai tầng. Có thể mở [góc phòng khách đã bố trí](http://127.0.0.1:4174/#noi-that) hoặc bật lớp trong **Khám phá**, **Mô phỏng** và **Tầng 2**. Tắt lớp để đối chiếu đồ hiện trạng hoặc khối nội thất sơ bộ.
- **Dự án** để lưu góc nhìn, xuất GLB hình học, PNG viewport và sao lưu hoặc nhập lại JSON của dự án. Bản ghi mới từ sao lưu được nhập gộp theo ID. Tệp JSON ngôi nhà là dữ liệu trong `data`, còn tệp sao lưu chứa phương án, ghi chú và góc nhìn.

## Kiểm tra

```powershell
npm.cmd test
npm.cmd run build
python -m http.server 4174 --bind 127.0.0.1 --directory dist
```

Mở terminal khác, chạy `node tests/browser.cjs` với Chrome và Playwright có sẵn. Có thể dùng `PLAYWRIGHT_MODULE` để trỏ tới gói Playwright đã cài, `PHONG_HOUSE_TEST_URL` để đổi URL và `PHONG_HOUSE_TEST_OUTPUT` để lưu ảnh QA.

[Kiến trúc, nguồn tham khảo và quyết định](docs/architecture.md) · [Cách bổ sung dữ liệu thực địa](docs/house-data.md) · [Checkpoint, hiệu năng và giới hạn](docs/status.md)
