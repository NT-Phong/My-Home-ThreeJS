# Kiến trúc PHONG HOUSE

## Dữ liệu và luồng chạy

`data/house.json` mô tả mốc tầng, không gian, camera, cấu kiện theo ID, vật liệu, các ô cửa và nguồn ảnh. `data/house.schema.json` là schema trao đổi phiên bản 1. `src/domain/house.js` kiểm tra thêm tính duy nhất của ID, kích thước và tham chiếu. `house.d.ts` mô tả các kiểu dữ liệu dành cho công cụ dùng TypeScript. `data/sample.json` có ID dự án và kho lưu riêng.

`src/engine/model.js` tạo lưới từ các hình học dùng chung. Viewer gom hình học theo lớp và vật liệu, giữ phạm vi tam giác tương ứng với ID để tra cứu từ raycast. Mặt bằng SVG chiếu lát cắt và ký hiệu cửa từ cùng dữ liệu. Đo dựa vào điểm 3D. Va chạm tầng trệt dùng hộp bao của các bộ phận đứng. Ảnh chỉ được tải khi mở tư liệu.

Phương án lưu độ dịch chuyển của cụm nội thất, đọc cùng dữ liệu hiện trạng và áp dụng khi dựng phương án. Dữ liệu gốc giữ nguyên khi áp dụng, hoàn tác hoặc so sánh. Kho lưu localStorage được tách theo ID dự án và chỉ chứa dữ liệu nhỏ như phương án, góc nhìn và ghi chú. File sao lưu hỗ trợ mở lại trên máy khác. Mỗi trình duyệt và cổng HTTP có vùng lưu riêng.

## Quyết định triển khai

- Giữ website tĩnh, Three.js r184 và JavaScript dạng ES module. HTML/CSS, model và các thao tác hiện có đã chạy nội bộ. Phần UI chưa chuyển sang React, Vite hay TypeScript strict toàn ứng dụng. Những kiểu domain có thể được sử dụng khi chuyển stack; không tạo hai viewer cho cùng một chức năng.
- Hình học sơ bộ dùng khối tham số theo khoảng tọa độ, trụ và ellipsoid. Đây là bước chuyển từ mô hình GLB sang dữ liệu gốc có thể dùng lại. Quan hệ chỉnh sửa tự động giữa tường, cửa và phòng sẽ cần mô hình tường theo tim tuyến và host opening rõ hơn.
- Ưu tiên walkthrough tầng trệt, đo theo tọa độ, SVG và phương án nội thất vì các đầu vào này có thật. Tầng trên, móng và tuyến MEP ẩn chưa có dữ liệu. Không sinh phần kết cấu chịu lực để làm đầy chế độ hiển thị.
- `src/ground_floor.py` lưu lại cách dựng hình ban đầu và có thể xuất từ dữ liệu chuẩn qua `--house-data`. Ứng dụng dựng trực tiếp từ JSON mỗi lần chạy. Nút xuất GLB xuất lưới và vật liệu cơ sở; các ánh sáng, họa tiết phát sinh trong viewer và bố cục giao diện thuộc trải nghiệm trình duyệt.

## Tham chiếu

- The Residence cho thấy cách đưa orbit, đi bộ, mặt bằng và bản vẽ vào cùng một nơi. Seijaku nối trải nghiệm đi qua các phòng với chế độ quan sát mô hình. [The Residence](https://the-agaba.github.io/the_residence/) · [Seijaku](https://mengto.github.io/seijaku/)
- House3D dùng dữ liệu nhà JSON. OpenPlan3D cung cấp ví dụ về lịch sử thao tác, chỉnh sửa bằng đơn vị thực và xuất tài liệu. OpenHouse3D phân biệt rõ vector PDF với bản scan và chỉ chạy dựng hình trên máy người dùng. [House3D](https://github.com/Rizskysky/house3d) · [OpenPlan3D](https://github.com/laanlabs/openPlan3D) · [OpenHouse3D](https://github.com/zyliu0/OpenHouse3D)
- BimDown cho thấy mô hình MEP cần nguồn đầu vào IFC hoặc hệ dữ liệu riêng, có quy đổi và nguồn gốc. Belgrade Arbor và ERA được tham khảo về cách dành không gian chính cho 3D và đặt công cụ quanh viewport. [BimDown](https://bim.jouledown.com/examples/duplex-apartment) · [Belgrade Arbor](https://belgradearbor.rs/) · [ERA](https://videinfra.com/work/era)
- Bộ skill được đọc gồm Fundamentals, Geometry, Interaction, Loaders, Performance và React Three Fiber. Đối chiếu các danh mục CloudAI-X, Three.js Claude Skill Package, three-agent-skills, r3f-skills và ThatOpen để đánh giá phạm vi; chưa cần cài thêm skill trùng hoặc IFC. [CloudAI-X](https://github.com/cloudai-x/threejs-skills) · [Three.js Claude Skills](https://github.com/Impertio-Studio/Three.js-Claude-Skill-Package) · [three-agent-skills](https://github.com/emalorenzo/three-agent-skills) · [r3f-skills](https://github.com/EnzeD/r3f-skills) · [ThatOpen](https://github.com/Impertio-Studio/ThatOpen-Claude-Skill-Package)
- HOME, Tutelia, Santal, Likova và Casa MU chưa đọc được qua công cụ duyệt nguồn của lượt này. Không dùng mã, mô hình hoặc hình ảnh từ các sản phẩm tham khảo.
