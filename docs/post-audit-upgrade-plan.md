# PHONG HOUSE · Đối chiếu audit và phương án nâng cấp

## Kết luận theo phiên bản

| Nhận xét trong báo cáo | Đối chiếu với HEAD 7c2ac30 | Quyết định |
|---|---|---|
| HTML ba cột ghép với CSS hai cột, task-controls bị ẩn, các nút và bộ lọc chưa nối | Đúng tại 0d207e6, commit chỉ thay đổi index.html. HEAD đã có workspace-layout.js, CSS ba cột, xử lý lớp cha của tab công cụ, tìm phòng và sơ đồ tầng. Bộ Playwright chạy thành công trên bản build từ HEAD trước lát nâng cấp. | Ghi nhận là lỗi hồi quy đã xử lý ở phiên bản mới. Giữ các kiểm thử visibility, drawer, focus, tìm kiếm và chuyển tác vụ để phát hiện tái diễn. |
| Avatar còn đơn giản, camera đi bộ còn thô | Đúng. Nhân vật dùng capsule/sphere. Va chạm hiện dùng hộp bao trong mặt phẳng XZ. Góc thứ ba lùi camera theo vùng còn trống, chưa có kiểm tra đường nhìn liên tục tới đầu nhân vật. | Ưu tiên kiểm soát camera và ca va chạm trước khi đánh giá rig và chuyển động bằng mắt. |
| Công cụ khảo sát đang làm việc trên các mảnh render | Đúng một phần. Đã có ID, phòng, nguồn và một số cụm. 804 mảnh hiện trạng có trạng thái ước lượng, chưa tạo thành registry đầy đủ theo tường, cửa, nội thất và quan hệ host. | Thêm thực thể có thể chọn và liên kết với các ID đang tồn tại. Dùng ID mảnh để duy trì tương thích với ghi chú và bản lưu cũ. |
| Bản vẽ kỹ thuật còn thiếu | Đúng. HEAD trước nâng cấp mới có mặt bằng SVG, thống kê phòng và in. Bản cập nhật này thêm mặt cắt ngang/dọc từ cùng mô hình. | Nghiệm thu mặt cắt trước khi bổ sung mặt đứng và các tờ chuyên biệt. |
| Chất lượng trình bày chưa thay đổi tương ứng với lượng chức năng | Hợp lý về hướng ưu tiên. Số file, kích thước mã và số mảnh chưa đo được chất lượng dựng hình, khả năng tìm công cụ hay mức độ khớp ảnh. Các số đo SwiftShader trước đây chỉ dùng để theo dõi trong môi trường kiểm thử. | So hình trước/sau ở cùng góc, chất lượng, kích thước viewport và nguồn ảnh. Tách hiệu năng GPU thật khỏi Chrome dựng phần mềm. |

Ảnh tham chiếu bản vẽ dùng để định hướng thứ bậc nét, ký hiệu và cách đọc hồ sơ. Ảnh nhân vật minh họa mức chi tiết mong muốn. Ảnh workspace minh họa cách bố trí công cụ quanh viewport. Dữ liệu kích thước, cấu kiện và tài sản của căn nhà thật vẫn lấy từ nguồn của dự án.

## Thứ tự thực hiện và điều kiện nghiệm thu

1. **Chốt nền đang hoạt động.** Chạy Chrome qua cả năm chế độ, kiểm tra mở công cụ thật từ bảng ngữ cảnh, thu gọn sidebar, tìm khu vực và chọn sơ đồ trên desktop/mobile. Giữ dữ liệu hiện trạng, ảnh, ID và phương án cũ. Chạy cùng bộ kiểm thử trước mỗi lần phát hành.
2. **Lát cắt bản vẽ.** Từ Kiểm tra mở đúng trục và vị trí cắt trong Bản vẽ, thay đổi vị trí và đối chiếu đường cắt trên sơ đồ. Xuất tệp SVG theo tờ đang xem. Hình chiếu phải từ các khối giao mặt phẳng, dùng đơn vị m và mốc sàn tương đối. Tờ sinh từ nguồn ước lượng phải ghi rõ. Mặt đứng chỉ chốt sau khi đối chiếu phạm vi mặt tiền đã có dữ liệu.
3. **Chất lượng xem và mô phỏng.** Chỉnh lần lượt góc nhìn, vật liệu và ánh sáng theo ảnh từng phòng. Ưu tiên gỗ, sàn, tường và vùng tiếp xúc. Hiệu ứng tốn GPU chỉ bật ở mức chất lượng phù hợp. Nghiệm thu camera ở lối hẹp, vách thang và cửa có đóng/mở. Sau đó dùng avatar low-poly có nguồn hợp lệ, rig và chuyển trạng thái đứng/đi/chạy. Kiểm tra cùng đường đi ở góc thứ nhất, góc thứ ba và màn hình cảm ứng. Cao độ thang và điểm kết thúc cần số liệu trước khi mô phỏng lên tầng.
4. **Khảo sát theo đối tượng.** Làm mẫu bằng tủ phòng khách. Chọn cả tủ từ cây hoặc 3D, đọc kích thước tổng hợp và các nguồn liên quan, mở ảnh đối chiếu, rồi xem các mảnh khi cần. Giữ tra cứu ID cũ. Mở rộng sang cửa, vách và các nhóm khác khi quan hệ giữa thực thể, mesh và ảnh đã được kiểm tra. Bổ sung ghi chú và lưu phép đo sau khi chọn đối tượng ổn định.
5. **Cải tạo có kiểm soát.** Dùng lại thực thể tủ để kéo, xoay, bắt lưới và nhập kích thước. Kiểm thử khoảng hở và chồng lấn trên các ca đã biết, rồi kiểm tra hoàn tác/làm lại, tải bản lưu cũ và so sánh cùng camera. Giữ thay đổi trong phương án riêng. Các biến thể thay đổi kết cấu cần dữ liệu khảo sát và người có chuyên môn đánh giá.
6. **Nghiệm thu bản phát hành.** Dùng Chrome và ít nhất một thiết bị cảm ứng, ưu tiên cả máy dùng GPU tích hợp. Ghi điều kiện đo, frame time, tải lần đầu và lỗi tương tác. Đối chiếu ảnh QA cùng góc và rà bàn phím, reduced motion, xuất tệp, nhập bản lưu.

## Tiến độ triển khai

- **Đợt bản vẽ.** Mặt cắt tham chiếu theo X/Z có đường định vị trên sơ đồ, kích thước từ mô hình, mốc sàn tương đối và xuất SVG theo tờ. Tờ cắt thể hiện các khối hộp của tường, cửa, sàn, trần và thang giao mặt phẳng. Có thu phóng và vừa khung cho màn hình hẹp.
- **Đợt mô phỏng.** Tinh chỉnh ánh sáng minh họa và vật liệu. Camera góc thứ ba co lại khi gặp vật cản. Nhân vật low-poly do dự án tạo có các khớp và animation clip đứng, đi, chạy.
- **Đợt khảo sát và cải tạo.** Tủ phòng khách chọn được từ danh sách hoặc trực tiếp trong mô hình. Kích thước tổng, 40 chi tiết và ảnh hiện trạng dùng dữ liệu có sẵn. Phương án lưu riêng vị trí và góc xoay, có kéo trên mặt bằng, bắt lưới 5 cm, kiểm tra va chạm và hoàn tác. Phương án JSON v1 đã lưu vẫn đọc được.

Các mục còn mở trong lộ trình gồm hiệu năng trên thiết bị thật, nghiệm thu hình ảnh từng khu vực, mở rộng nhóm đối tượng và chỉnh sửa kích thước. Kích thước và khoảng hở hiển thị tiếp tục mang trạng thái ước lượng theo dữ liệu nguồn. Xem điều kiện và phạm vi kiểm thử ở [checkpoint](status.md).
