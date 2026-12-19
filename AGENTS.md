# PHONG HOUSE

- Giữ `data/house.json` là dữ liệu chính cho 3D, mặt bằng, đo đạc, va chạm và xuất tệp. `data/sample.json` là nhà mẫu riêng. Giữ ID của cấu kiện qua các lần hiệu chỉnh.
- Dùng mét với X đi từ trước ra sau, Y hướng lên và Z sang phải nhìn từ cửa chính. Hướng Bắc chưa biết. Giữ nguồn và trạng thái xác minh ở từng cấu kiện.
- Cập nhật chữ ký TypeScript và schema khi thay đổi hợp đồng dữ liệu. Đặt tính toán thuần trong `src/domain` hoặc `src/engine`, giữ DOM ở viewer và workspace.
- Tách bản hiện trạng khỏi các phương án. Không bổ sung móng, kết cấu, hệ thống ẩn, tầng trên hoặc dữ liệu an toàn từ suy đoán.
- Duy trì khả năng chạy từ máy chủ tĩnh, không dùng dịch vụ bên ngoài để xử lý dữ liệu nhà. Chỉ dùng thư viện hoặc tài nguyên bên thứ ba với giấy phép phù hợp.
- Kiểm tra `npm.cmd test`, `npm.cmd run build` và các luồng Chrome bị ảnh hưởng. Ghi rõ kết quả thực tế trong `docs/status.md`. Đánh giá GPU tích hợp và mobile thật riêng với bài kiểm thử Chrome dựng phần mềm.
