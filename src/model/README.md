# Mô hình tầng trệt

- [tang-tret.glb](tang-tret.glb) chứa mô hình 3D với tường đủ chiều cao và mặt trên để mở. Trong Blender, chọn **File → Import → glTF 2.0**. Đổi viewport sang **Material Preview** để xem màu vật liệu.
- [tang-tret-co-tran.glb](tang-tret-co-tran.glb) là tệp tham khảo có thêm trần gân và nẹp gỗ. Website PHONG HOUSE dựng hình học từ [dữ liệu nhà](../../data/house.json).
- [tang-tret-phoi-canh.png](tang-tret-phoi-canh.png) là góc cắt để xem bố cục và hành lang bên phải.

## Mở website

Tại thư mục gốc, chạy `python -m http.server 4173 --bind 127.0.0.1` và mở [website trên máy này](http://127.0.0.1:4173/). Ứng dụng dùng Three.js r184 lưu sẵn trong `vendor/three` và chạy từ máy chủ tĩnh. Kéo để xoay hoặc dịch mặt bằng, cuộn để thu phóng và chọn khu vực trong thanh bên để chuyển góc nhìn. Sau khi chọn khu vực, chọn **Cận cảnh** để xem vật thể ở gần. Mục **Tư liệu gốc** mở ảnh và bản vẽ dùng khi dựng. Thao tác đo, mô phỏng và sao lưu có trong [hướng dẫn chính](../../README.md).

## Cách đọc nguồn

Mặt bằng dài 15 m, ngang khoảng 5,4 m. Dãy có ghi phòng khách, thang, phòng ngủ và bếp phù hợp với các ảnh hiện trạng, nên được dùng làm trục bố cục cho bản dựng tầng trệt. Các mốc dọc nhà là 0, 5, 7, 11 và 15 m. Dãy ban công, phòng thờ và hai phòng ngủ được giữ ở bản vẽ tham chiếu cho giai đoạn sau.

Ảnh được dùng để dựng vách thang giật cấp có hốc, ô thông và ô lấy sáng của hành lang, hai mặt tường bếp liền kề có cửa kim loại và ô sáng, cùng các chi tiết hoàn thiện. Mốc 15 × 5,4 m và 5 + 2 + 4 + 4 m lấy từ bản vẽ tay. Trần 3,2 m, lối đi khoảng 1,03 m, ô thông hành lang cao 2,23 m, bề dày tường, kích thước ô cửa, kích thước hốc và hướng kết thúc cầu thang đều là ước lượng. Việc gán ô sáng bếp lên tường trái và cửa kim loại lên tường hậu cũng là ước lượng. Khu vệ sinh ngoài chưa có ảnh và kích thước.

Các số đo đồ gỗ, khung kính, nẹp, đèn, ổ cắm và đầu chờ ống cũng là ước lượng theo ảnh. Tranh phong cảnh trong phòng khách là minh họa. Phản xạ vật liệu trong website dùng ánh sáng môi trường để đọc bề mặt.

## Chỉnh mô hình

Đơn vị là mét. Tọa độ GLB dùng trục X từ mặt trước tới bếp, Y hướng lên và Z sang bên phải khi nhìn từ cửa chính. Điểm gốc là góc trái phía trước tại cốt sàn hoàn thiện. Mô hình gom theo sàn, các mặt tường, phòng ngủ, bếp và lõi thang.

Chạy từ thư mục gốc của workspace. Để xuất lại từ số đo chuẩn của website, sửa [dữ liệu nhà](../../data/house.json) theo [hướng dẫn nhập số đo](../../docs/house-data.md).

```powershell
python src/ground_floor.py --house-data data/house.json
python src/ground_floor.py --house-data data/house.json --ceiling
```

Lệnh thứ hai xuất trần thạch cao phẳng theo dữ liệu nhà hiện tại. Ảnh góc cắt PNG trong thư mục là ảnh của bộ dựng sơ bộ.
