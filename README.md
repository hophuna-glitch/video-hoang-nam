# video-hoang-nam
làm video tự động 

## Sợi Chỉ Đỏ — web game co-op online cho hai người

Game phiêu lưu lấy cảm hứng từ lối chơi của *It Takes Two*. Hai vợ chồng Minh và Thư bị Ông Tơ biến thành búp bê giấy, cổ tay buộc chung một sợi chỉ đỏ, và phải cùng nhau đi hết cuốn truyện. Đồ hoạ búp bê giấy kiểu chibi anime, toàn bộ vẽ bằng code (Canvas). Mã nguồn nằm trong thư mục [`docs/`](docs/).

**Bản hiện tại: vertical slice Chương 1 "Bàn Học Của Bông"**

| Cảnh | Kiểu co-op | Cơ chế |
|---|---|---|
| Mở đầu | — | Cutscene: Bông buộc chỉ đỏ, Ông Tơ xuất hiện |
| Màn 1 · Sợi Dây Đầu Tiên | Lần lượt | Minh cắt vách giấy; Thư giật chỉ kéo Minh bay về phía mình; đứng lên đầu nhau; nút bấm mở bậc thang |
| Màn 2 · Thuyền Giấy | Đồng thời | Mỗi người một mái chèo; chèo cùng lúc thì thuyền đi thẳng và nhanh ("Đồng lòng") |
| Màn 3 · Cục Tẩy Khổng Lồ | Kết hợp | Boss 3 pha, độ khó tăng dần; đứng hai bên rồi cùng bấm để siết chỉ |
| Mini-game · Kéo Co Chỉ Đỏ | Đối kháng | Chạm nhanh, chạm đúng nhịp vàng để kéo mạnh gấp ba |
| Kết chương | — | Lời thoại thay đổi theo người thua trò kéo co |

### Cách chơi

1. Cả hai mở link game trên điện thoại và xoay ngang màn hình.
2. Người thứ nhất bấm **Tạo phòng**, rồi gửi mã 4 ký tự hoặc link mời (nút *Sao chép link mời*) qua Zalo/Messenger.
3. Người thứ hai mở link mời, hoặc nhập mã rồi bấm **Vào phòng**.
4. Chủ phòng chọn vai (Minh hoặc Thư) và bấm **Bắt đầu**.

Điều khiển cảm ứng: ◀ ▶ để di chuyển, ⤒ để nhảy, nút đỏ là kỹ năng (Minh: cây kéo, Thư: giật chỉ). Ở màn thuyền và kéo co thì chạm bất kỳ đâu trên màn hình.
Trên máy tính có thêm chế độ *2 người, 1 bàn phím*: Minh dùng A D W S, Thư dùng ← → ↑ ↓.

### Đưa game lên mạng bằng GitHub Pages

Settings → Pages → *Build and deployment* → Source: **Deploy from a branch** → chọn nhánh chứa code game (nhánh `main` sau khi merge) và thư mục **`/docs`** → Save.
Sau 1–2 phút game chạy ở `https://hophuna-glitch.github.io/video-hoang-nam/`.

### Kỹ thuật

- Online P2P bằng WebRTC qua [PeerJS](https://peerjs.com/) (đã đóng gói sẵn trong `docs/vendor/`, giấy phép MIT). Máy tạo phòng chạy toàn bộ mô phỏng 60 lần/giây và gửi trạng thái 30 lần/giây; máy kia gửi thao tác bấm nút và vẽ lại trạng thái nhận được.
- Ghép phòng dùng máy chủ công cộng miễn phí của PeerJS. Khi mạng chặn kết nối trực tiếp (một số mạng 4G), PeerJS tự chuyển sang máy chủ TURN mặc định đặt ở EU/US, nên độ trễ sẽ cao hơn. Có thể gắn TURN riêng bằng cách khai báo `window.SCD_ICE = [...]` trước khi nạp game.
- Không có bước build: JavaScript thuần, mở `docs/index.html` qua một web server bất kỳ là chạy.

```
docs/
  index.html, css/style.css
  js/core.js       tiện ích, màn hình logic 720px
  js/input.js      cảm ứng đa điểm + bàn phím
  js/net.js        kết nối PeerJS, mã phòng
  js/audio.js      âm thanh tổng hợp WebAudio
  js/art.js        nhân vật búp bê giấy, bối cảnh, UI
  js/physics.js    vật lý platformer, sợi chỉ, cú giật chỉ
  js/story.js      kịch bản thoại
  js/scenes/       cutscene, platform (màn 1), boat (màn 2), boss (màn 3), tug (kéo co)
  js/game.js       vòng lặp, mạch truyện, đồng bộ online, phòng chờ
```

### Kiểm thử

- `node test/sim.mjs`: bot tự chơi qua từng màn bằng chính logic game, kiểm tra các ràng buộc thiết kế (không ai qua màn một mình được) và toàn bộ lời thoại. Không cần cài gì thêm.
- `node test/browser.mjs`: chụp màn hình từng cảnh trên Chromium, và giả lập hai điện thoại chơi online (kết nối, đổi vai, điều khiển cảm ứng, rớt mạng rồi vào lại). Cần `playwright` và `peer`, cùng một web server phục vụ `docs/` ở cổng 8080.
