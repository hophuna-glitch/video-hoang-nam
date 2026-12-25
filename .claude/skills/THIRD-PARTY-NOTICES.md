# Skill bên thứ ba

Các skill trong thư mục này được sao chép nguyên văn từ hai kho mã nguồn mở, không chỉnh sửa nội dung.

| Skill | Nguồn | Phiên bản (commit) | Giấy phép |
|---|---|---|---|
| `threejs-game-director`, `threejs-gameplay-systems`, `threejs-aaa-graphics-builder`, `threejs-aaa-vfx-builder`, `threejs-game-ui-designer`, `threejs-debug-profiler`, `threejs-qa-release`, `threejs-3d-generator`, `threejs-image-generator`, `threejs-audio-generator` | [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | `def2d5b2525bde4cfc1a4f4be33049f7a09c60c9` | MIT — `licenses/threejs-game-skills-MIT.txt` |
| `platformer`, `game-feel`, `level-design`, `game-ui-ux`, `camera-systems`, `threejs-materials-lighting`, `threejs-scene-setup`, `web-game-playtest` | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | `2edd54a2af7234030770e862b155057df79988be` | Apache-2.0 — `licenses/awesome-gamedev-agent-skills-Apache-2.0.txt`, `licenses/awesome-gamedev-agent-skills-NOTICE.txt` |

Ghi chú:
- Ba skill `threejs-3d-generator`, `threejs-image-generator`, `threejs-audio-generator` chỉ gọi dịch vụ bên ngoài (Tripo, Gemini, ElevenLabs) khi có API key tương ứng trong biến môi trường. Không có key thì các skill khác dùng đồ hoạ và âm thanh dựng bằng code.
- Từ bộ awesome-gamedev-agent-skills chỉ lấy các skill dùng được cho game web 2.5D; các skill cho Godot, Unity, Unreal và skill `router` không được cài.
