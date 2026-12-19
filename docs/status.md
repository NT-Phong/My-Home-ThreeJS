# Checkpoint PHONG HOUSE

## Trạng thái triển khai

| Phase | Trạng thái | Phạm vi checkpoint |
|---|---|---|
| 0 · Discovery & Foundation | Đã triển khai và kiểm tra | Dữ liệu hiện trạng tách khỏi nhà mẫu, schema v1, nguồn thông tin, trục và đơn vị, kiến trúc và hướng dẫn dữ liệu. |
| 1 · Core House Model | Đã triển khai cho tầng trệt | 3D tham số theo kích thước cấu kiện, orbit và góc nhìn cố định, các lớp, chọn cấu kiện, mặt bằng 2D. Trần là phần nhìn thấy từ trong nhà. |
| 2 · Interactive House Explorer | Một phần | Góc thứ nhất và thứ ba, minimap theo vị trí, đổi điểm xuất phát, nhận diện phòng khi đi bộ, va chạm hộp bao, cửa phòng ngủ. Camera góc thứ ba co lại trước vật cản và lùi dần khi thông thoáng. |
| 3 · Technical Workspace | Một phần | Inspector theo ID, chọn cả tủ phòng khách và xem 40 chi tiết, ảnh đối chiếu, ghi chú khảo sát, đo hai điểm và bắt đỉnh, clipping X/Y/Z, lớp thiết bị nhìn thấy, mặt bằng cùng mặt cắt ngang/dọc SVG, in và thống kê diện tích. |
| 4 · Renovation | Một phần | Dịch và xoay tủ phòng khách trên mặt bằng, bắt lưới 5 cm, kiểm tra chồng lấn và khoảng hở tới biên phòng theo mô hình, hoàn tác/làm lại, so sánh chung camera và nhập bản sao lưu JSON v1. |
| 5 · Advanced Simulation | Một phần | Điều chỉnh tầm mắt, nhân vật low-poly có khớp và chuyển trạng thái đứng/đi/chạy, ánh sáng ngày/đêm minh họa. |
| 6 · UX & Optimization | Một phần | Responsive, điều khiển chạm, render khi thay đổi, gom hình học, chất lượng thấp/cân bằng/cao, ảnh tư liệu tải khi cần. |
| 7 · Production Readiness | Một phần | Build bản tĩnh, kiểm thử Node, luồng tự động Chrome và ảnh QA. Chạy trên localhost. |
| Phương án tầng 2 | Mẫu công năng và đi bộ liên tầng | Bố trí theo `lau-2-new.jpg` với bồn hoa ngoài ban công, phòng thờ, hai phòng ngủ, WC và hành lang dọc có cửa sổ lấy sáng. Ô chờ khớp thang tầng trệt. Có trần thạch cao phẳng, cánh cửa tương tác, chế độ cắt, mặt bằng và xuất SVG/GLB. |

## Đầu vào và giới hạn

- **Cần dữ liệu nhà thực tế:** mặt tiền chi tiết, cấu tạo mái ngoài, vệ sinh phía sau, hướng Bắc, các kích thước chưa đo và vị trí kết thúc thang. Tầng 2 là phương án sơ bộ với ô chờ lấy theo mô hình tầng trệt. Đi bộ liên tầng dùng các mặt bậc đã dựng và đoạn nối đề xuất dưới ô chờ.
- **Cần người có chuyên môn đánh giá:** chịu lực, hệ móng, cột/dầm, nguy cơ nứt hoặc thấm, phá tường và nâng tầng. Ghi chú khảo sát là dữ liệu người dùng nhập.
- **Chưa triển khai:** nhiều tầng thực, mặt đứng SVG, exploded view, editor tường gia chủ, so sánh chia đôi/overlay, bố trí nhiều người, ngồi/nằm/nấu, mô phỏng thời tiết, luồng gió, IFC/DXF, nhập hoặc phân tích PDF vector/scan. Mặt cắt SVG chỉ vẽ các khối hộp thực sự giao mặt phẳng cắt. Chế độ thiết bị chỉ tô màu các đầu chờ và thiết bị nhìn thấy trong ảnh. Góc ngày/đêm không tính thiên văn.
- Đi bộ dùng hộp bao. Cửa phòng ngủ có bản lề mô phỏng với trục ước lượng. Nhân vật low-poly do dự án tạo bằng hình học Three.js, với các khớp rời và animation clip. Ánh sáng cửa sổ là minh họa theo vị trí ô mở. Họa tiết gỗ, gạch và tường có độ nổi ở mức chất lượng cân bằng và cao.
- Cải tạo kiểm tra các cấu kiện đã mô hình hóa. Khoảng hở tới biên phòng tính từ đường bao tủ đến biên chữ nhật của phòng trong dữ liệu. Trình chỉnh sửa hiện áp dụng cho vị trí và góc xoay của tủ phòng khách.
- Tệp GLB từ ứng dụng có hình học và màu/vật liệu cơ sở, còn họa tiết trình bày của viewer nằm trong website. Trạng thái cửa khi đi bộ là tạm thời. In/PDF qua hộp thoại trình duyệt. Sao lưu lưu kèm dự án hiện trạng theo ID; nhập tệp nhà thành một dự án khác chưa có UI.
- Phiên bản này sử dụng JavaScript ES modules và khai báo kiểu domain. Chưa di chuyển giao diện sang React/Vite. Build chỉ đóng gói file tĩnh, không cần cài thêm dependency runtime.

## Hiệu năng

Bài đo dùng Chrome headless với SwiftShader ở viewport 1440 × 960, bản tĩnh từ localhost. Ở góc mặc định sau khi thêm cửa động, bộ đếm đọc **81 draw calls và 9.802 tam giác**. First frame quan sát khoảng 2,7–4,0 giây, gồm thời gian trình duyệt tải trang, chuẩn bị cảnh và thực thi bài kiểm thử. Dữ liệu tầng trệt có 584 cấu kiện sau khi cập nhật trần thạch cao. Bộ xem dùng vật liệu và hình học chia sẻ, mesh gộp theo lớp, ảnh tải theo yêu cầu và bản đồ bóng chỉ cập nhật khi lớp hoặc hình học thay đổi. Bài kiểm tra canvas đứng yên xác nhận số frame giữ nguyên qua các nhịp RAF được kiểm tra. Chưa đo FPS ổn định, bộ nhớ nhiều giờ, WebKit, Firefox, GPU tích hợp hay thiết bị thật nên chưa xác nhận chuẩn 30/60 FPS.

## Cảm nhận tỷ lệ tầng trệt

Hình học sàn và bản vẽ tham chiếu cùng dùng phủ bì 15 × 5,4 m. Toàn cảnh 3D căn khung theo chiều dài, chiều ngang và chiều cao tầng. Mặt bằng trong Khám phá có đường kích thước phủ bì. Góc nhìn đi bộ giữ tầm mắt theo mô hình và điều chỉnh góc mở theo tỷ lệ viewport. Nút **Đi từ cửa** đưa người xem vào ngay sau cửa chính, hướng về phòng khách và vách thang.

Bản vẽ ghi khoang phòng khách dài 5 m. Vùng lọt lòng trong mô hình là **4,79 × 5,10 m**, hành lang rộng **1,03 m** và trần cao **3,20 m**, đều là ước lượng. Bảng **Số đo ước lượng** hiện kích thước lọt lòng khi chọn từng phòng tầng trệt. Nhìn từ cửa, vách thang trong ảnh có tỷ lệ bề rộng so với chiều cao khác với bản dựng. Cần đo tại nhà để hiệu chỉnh hình học của vách và trần.

Góc thứ nhất có chế độ rộng lấy ảnh phòng khách và hành lang làm tham chiếu. Các ảnh dùng ống kính tương đương 13 mm. Điểm đứng phòng khách đặt gần ngưỡng cửa và hướng nhìn hạ nhẹ để thấy cả sàn và lối sang hành lang. Tùy chọn góc tự nhiên nhìn từ cùng điểm đứng. Khi chọn phòng, camera dùng vị trí tham chiếu của phòng nếu vị trí thuộc khu vực đó và kiểm tra va chạm trước khi đặt. Nút đặt lại trở về điểm xuất phát vừa chọn. Ánh sáng ban ngày trong góc thứ nhất lấy hướng từ các ô cửa trong mô hình. Nền sáng sau ô cửa và độ bóng sàn là minh họa.

Màu sơn tường và gạch ốp trong góc thứ nhất ban ngày được hiệu chỉnh theo ảnh nội thất. So sánh ảnh cùng góc trong Chrome cho thấy vùng sơn và gạch ốp tại phòng khách và hành lang sáng hơn, với sắc gạch ngả xám lạnh. Màu hiển thị là ước lượng bằng ảnh, chưa có mẫu màu đo tại chỗ.

## Kiểm tra checkpoint

- `npm.cmd test`: 18 bài. Bố trí mới kiểm tra đường từ chiếu tới qua hành lang đến ban công, phòng thờ, hai phòng ngủ và WC với lớp nội thất Việt đang bật.
- `npm.cmd run build`: đóng gói bản tĩnh và tạo GLB từ dữ liệu chuẩn.
- Chrome: tải mô hình thật và mẫu, preset/chất lượng/lớp, kiểm tra cấu kiện, ghi chú, đo, cắt, bản vẽ, di chuyển, minimap, cửa, hoàn tác/làm lại, xem trước/sau, tải lại và bố cục 390 px. Kiểm tra nội dung tải xuống cho SVG, CSV, PNG, GLB và JSON. Hộp thoại in đã được tích hợp qua trình duyệt, chưa xác minh tệp PDF qua máy in hệ thống.
- Bố cục workspace: kiểm tra thu gọn độc lập hai bảng desktop, tìm khu vực không dấu, chọn từ sơ đồ tầng, chuyển Tác vụ/Hiển thị, bảng trượt, phím Esc và giới hạn ngang của trình duyệt ở 390 px và 320 px.
- Bản cắt tham chiếu: Chrome đã kiểm tra chuyển trục/vị trí từ Kiểm tra sang Bản vẽ, chỉnh thanh vị trí, đường định vị, tải SVG theo tờ và phóng to/vừa khung ở 390 px. Mô hình JSON và ảnh tham chiếu giữ nguyên.
- Đợt cải tiến mô phỏng và tủ: Chrome đã kiểm tra đi bộ bằng bàn phím và chạm giả lập ở 320 px, đổi camera và điểm xuất phát, chọn tủ và mở ảnh, kéo mặt bằng, nhập góc xoay, từ chối vị trí va chạm, hoàn tác, so sánh, xuất GLB có góc xoay, sao lưu JSON và tải lại phương án.
- Đợt tinh chỉnh tỷ lệ: kiểm tra tám góc khối bao tại sáu tỷ lệ khung từ 0,46 đến 2,5. Chrome đã xác nhận hai đường kích thước theo tỷ lệ 15/5,4, nhãn đọc được ở 320 px, nút Đi từ cửa đặt đúng khu vực phòng khách và có thể đi bằng nút cảm ứng giả lập. Build và 11 kiểm thử Node đạt.
- Đợt tinh chỉnh góc thứ nhất: Chrome đã kiểm tra chuyển khung rộng và tự nhiên tại cùng vị trí, đi rồi đặt lại về cửa, chọn điểm nhìn ở đầu hành lang, chuyển sang góc thứ ba và di chuyển ở 320 px bằng cảm ứng giả lập. Đã đối chiếu ảnh chụp mô hình với ảnh phòng khách và hành lang. Build và 11 kiểm thử Node đạt.
- Đợt phương án tầng 2: Chrome đã kiểm tra 3D, chọn ô thang trên mặt bằng, xem hai tầng, tải SVG và GLB riêng, màn hình 320 px và trở về tầng trệt. Nhà mẫu ẩn phương án. Build và 12 kiểm thử Node đạt. [Đối chiếu và bố cục tầng 2](upper-floor-concept.md)
- Lối vào lầu: Chrome đã kiểm tra nút **Hai tầng** từ góc Phòng khách, nút **Tầng trệt** để quay lại, mở và tải lại liên kết `#hai-tang`, cùng thanh công cụ ở 320 px.
- Mô phỏng liên tầng: Chrome đã kiểm tra đi từ chân thang qua chiếu nghỉ lên tầng 2, đổi sơ đồ đúng tầng và đi ngược về tầng trệt. Chế độ Hai tầng hiển thị mái và tường đủ cao, có tùy chọn cắt để thấy ô thang. GLB xuất riêng chứa mái và bậc nối. Kiểm thử dùng Chrome giả lập GPU, cùng 13 bài Node và bản build tĩnh.
- Cửa và ban công theo ảnh: Chrome đã kiểm tra góc Mặt tiền, liên kết trực tiếp, trở về hiện trạng, lối đi liên tầng và dữ liệu cửa lầu cùng bồn cây trong GLB phương án. Ca đi bộ chạy ở chất lượng tiết kiệm trên Chrome giả lập GPU. Build và 14 bài Node đạt.
- Ngoại cảnh: Chrome đã kiểm tra góc lối hông và góc hàng rào, bật tắt mái hiên, đi bộ tới đất sau, xuất GLB gồm ngoại cảnh và nhà, cùng bố cục 320 px. Bộ kiểm thử hồi quy, 15 bài Node và build đều đạt. [Giả định ngoại cảnh](upper-floor-concept.md#ngoại-cảnh-theo-mô-tả-của-gia-chủ)
- Lan can kính ô thang: Chrome đã kiểm tra độ trong của vật liệu trong GLB, đi từ tầng trệt lên lầu và xuống lại. Build và 16 bài kiểm thử Node đạt.
- Nội thất Việt: Chrome đã kiểm tra hiển thị hai tầng, bật tắt lớp, đọc cấu kiện nội thất trong GLB, đi tới bậc thang và khung 320 px. Build và 17 bài Node đạt. [Danh mục nội thất](upper-floor-concept.md#nội-thất-việt-đề-xuất)
- Bố trí lầu 2 mới: build, 18 bài Node và luồng hồi quy Chrome SwiftShader đạt. Chrome đã kiểm tra chọn khu vực trên mặt bằng, mở ảnh gốc, mở và tải lại liên kết `#lau-2-moi`, bố cục 320 px, đi qua hai vế thang và tải SVG/GLB có dải cây và WC. [Bố cục và số đo ước lượng](upper-floor-concept.md)
- Hiển thị mái lầu 2: build và 18 bài Node đạt. Chrome SwiftShader đã kiểm tra mái xuất hiện mặc định trong 3D lầu 2, bật tắt ở cả góc lầu 2 và hai tầng, đồng bộ công tắc, bố cục 320 px và ẩn nút khi chuyển sang mặt bằng hoặc tầng trệt.
- Cửa và bồn hoa lầu 2: build, 18 bài Node và toàn bộ luồng Chrome SwiftShader đạt. Kiểm thử xác nhận cửa sổ cùng trục với tầng trệt và đường đi thay đổi đúng theo trạng thái cửa. Chrome đã kiểm tra mở đóng cửa WC sau khi đi lên thang, hai cửa sổ bên hông, bồn hoa ngoài ban công, bốn cung cửa trên mặt bằng và cấu kiện cửa trong GLB.
- Tay vịn cầu thang: build và 18 bài Node đạt. Chrome SwiftShader đã kiểm tra tay vịn nhìn từ chiếu tới, đi qua cả hai vế khi lên và xuống, cùng các đoạn nghiêng trong GLB xuất từ ứng dụng.
- Lan can kính bên phải vế thang: thay tay vịn ốp vách bằng các tấm kính nghiêng tại mép hở. Build và 18 bài Node đạt. Chrome SwiftShader đã kiểm tra điểm đứng bị chặn khi đi ngang vào kính, hành trình lên xuống cả hai vế và kính trong suốt có độ dốc trong GLB.
- Trần thạch cao lầu 2: build và 18 bài Node đạt. Chrome SwiftShader đã kiểm tra trần phẳng nhìn từ ô thang, nút Mái trong góc hai tầng và vật liệu thạch cao trong GLB.
- Trần thạch cao tầng trệt: dùng cùng vật liệu với lầu 2, giữ cao độ ước lượng 3,20 m và tăng ánh sáng hắt trong góc nhìn ban ngày. Build và 18 bài Node đạt. Chrome đã kiểm tra góc đi từ cửa, đi qua ô thang và các bản GLB tầng trệt, hai tầng.
- Đối chiếu tỷ lệ phòng khách: build và 18 bài Node đạt. Chrome đã kiểm tra góc đứng gần cửa, đổi ống kính tại cùng điểm đứng, đi rồi đặt lại, số đo lọt lòng của phòng khách và hành lang, cùng bố cục 320 px. Ảnh so sánh cùng khung cho thấy cửa sổ bên phải và sàn phòng khách rõ hơn.
