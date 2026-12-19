# Bổ sung dữ liệu hiện trạng

1. Chọn gốc tại góc trái mặt trước, trên sàn đã hoàn thiện. Đo theo mét từ cùng một gốc. Ghi rõ phủ bì hay lọt lòng và ghi ngày đo.
2. Ưu tiên bề ngang ngoài và trong, cao độ trần từng khoang, bề rộng hành lang và khoảng cách từ đầu nhà tới hai cạnh mỗi ô cửa. Với cửa sổ, đo sàn tới bậu và tới đỉnh ô.
3. Chụp cầu thang từ phòng khách, từ hành lang và từ vị trí thấy điểm kết thúc. Đếm bậc, đo rộng vế, cao bậc, mặt bậc, cao độ và kích thước chiếu nghỉ. Ảnh hiện có mới xác nhận được một phần bậc và mặt vách trang trí.
4. Chụp mặt tiền, khu phía sau bếp và vị trí vệ sinh ngoài. Thêm ảnh chụp có vật làm chuẩn kích thước nếu số đo còn thiếu. Ghi lại điểm chụp và hướng nhìn.
5. Cập nhật `bounds` theo thứ tự `[xMin, yMin, zMin, xMax, yMax, zMax]`, nguồn ảnh hoặc bản vẽ liên quan và trường `state`. Giữ nguyên ID. Với dữ liệu đo thay cho ước lượng, kiểm tra lại cả vị trí ô cửa, lát cắt, phần va chạm và các chi tiết phụ thuộc trước khi chuyển sang `measured`.

| Trạng thái | Áp dụng |
|---|---|
| `measured` | Có số đo tại nhà |
| `documented` | Đọc từ bản vẽ hoặc hồ sơ |
| `estimated` | Dựng xấp xỉ theo ảnh hoặc tỷ lệ |
| `proposed` | Dữ liệu phương án hoặc ví dụ |
| `unknown` | Thiếu nguồn để xác minh |

Hướng Bắc, hiện trạng móng, dầm, cột chịu lực, cốt thép và tuyến âm tường cần nguồn khảo sát riêng. Khi tính chuyện nâng tầng, chuyển hồ sơ hiện trạng và phương án cho người có chuyên môn đánh giá công trình cụ thể.
