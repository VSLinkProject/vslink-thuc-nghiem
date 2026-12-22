# VSLink Thực nghiệm (offline)

Web chạy buổi thực nghiệm tại trường (bản **TN2**, 12/2026), trả lời **RQ2**: học từ vựng VSL **có phản hồi tự động** (Mèo chấm và giải thích) so với **chỉ xem video mẫu**.

Code tách từ [VSLink](https://github.com/VSLinkProject/vslink) và dùng lại mô hình ONNX, MediaPipe, phần chấm, Mèo và video mẫu. Các phần Dịch, Ghép câu, Đố vui, Tiến độ, Góp ý và Worker Gemini đã được bỏ.

## TN2 (12/2026): một lượt khoảng 30 phút

| Bước | Màn hình | Web ghi lại |
| --- | --- | --- |
| 0 | Người hướng dẫn nhập mã **P001…** (chạy thử T001…) và tên máy; mã P phải tick "phụ huynh đã ký" (danh sách GVCN) | mã, nhóm G1–G4, máy, dòng `cau-hinh` (bộ từ, mô hình, kế hoạch) |
| 1 | **Phiếu đồng ý** (theo mẫu IVd): đọc, tick 3 ý, họ tên + lớp + năm sinh, ký tay trên màn hình | chỉ dòng `dong-y` (không tên); phiếu có tên đi **Sheet riêng** |
| 2 | Hướng dẫn: giơ tay → ký → hạ tay, tập một lần | số lần tập |
| 3 | Bài trước: **12 video**, chọn nghĩa trong **6 đáp án** (đúng + từ dễ nhầm + 4 từ khác) hoặc "Mình không biết" | đáp án, đúng/sai, ms |
| 4 | Học bộ 1: **6 từ**, gợi ý **3 phút** (hết giờ không tự chuyển, mở nút để tự bấm sang), được bấm xong sớm sau **1 phút** nếu đã ký thử cả 6 từ (thời gian học thật là một kết quả) | mỗi lần ký: hạng, p, **tre_ms**, **thay_tay**, lần bị bỏ |
| 5 | 3 câu thang 1–7 | điểm |
| 6 | Học bộ 2 (điều kiện còn lại) + 3 câu | như trên |
| 7 | **Nghỉ 2 phút** (không bấm qua được) | |
| 8 | Bài sau: 12 video (thứ tự khác) | như bước 3 |
| 9 | Ký lại 12 từ theo tên, không mẫu, không chấm; ghi keypoint | hạng, p + keypoint (để chuyên gia chấm mù) |
| 10 | **UMUX-Lite** (2 câu) + 1 câu góp ý | điểm, góp ý |

Mọi máy đặt cùng một tư thế ngồi (xem kịch bản; web ghi loại máy ở dòng `cau-hinh` và tỉ lệ thấy tay mỗi lần ký). Trang Quản trị có nút **chấm lại video mẫu + khung mẫu bằng mô hình đang chạy** (luật chọn từ 1 và 3). Tải lại trang thì làm tiếp đúng bước (web ghi dòng `tai-lai`); lỗi JavaScript ghi dòng `loi-js`.

### Hai điều kiện: cùng trang, chỉ khác phản hồi

| | Không phản hồi | Có phản hồi |
| --- | --- | --- |
| Video mẫu, camera tự tập | Có | Có |
| Đúng / Gần đúng / Chưa đúng + âm báo | Ẩn (mô hình vẫn chạy để ghi số) | Hiện |
| Phần nào khác mẫu + "Xem lại: bạn và mẫu" | Ẩn | Hiện (giống trang Học web chính) |
| Mèo nhận xét | Ẩn | Lời soạn sẵn, không gọi Gemini |

Nhóm = `(số − 1) mod 4 + 1` (P001 → G1, P002 → G2…). G1: A có → B không · G2: A không → B có · G3: B có → A không · G4: B không → A có.

### Hai bộ từ (script `scripts/chon-tu/chon_tu.py`, chốt 18/12/2026)

| Bộ A | Bộ B |
| --- | --- |
| Tàu hỏa ↔ Tỉnh (2 tay) | Sữa ↔ Trà (2 tay) |
| Xe máy ↔ Xe đạp (2 tay) | Trà ↔ Nồi cơm điện, Trà ↔ Quả dừa (2 tay) |
| Con vịt, Cái kéo (1 tay) | Ông nội, Điện thoại (1 tay) |

↔ = cặp dễ nhầm (ma trận nhầm lẫn mô hình B1). Luật chọn và số liệu từng từ ở đầu **`src/lib/thuc-nghiem/cau-hinh.ts`**: mọi thứ cần đổi (từ, thời gian, câu hỏi, nội dung phiếu đồng ý) đều nằm trong tệp này.

## Cài đặt lần đầu (người giữ repo)

1. Giải nén `vslink-thuc-nghiem.zip`. Trong GitHub Desktop chọn **File → Add local repository** và trỏ tới thư mục vừa giải nén. App báo chưa phải repo thì bấm **create a repository**, sau đó **Publish repository**. Ở mục Organization chọn **VSLinkProject** và **bỏ tick "Keep this code private"** (GitHub Pages miễn phí cần repo public).
2. Bật Pages: **Settings → Pages → Source: GitHub Actions**. Web sẽ ở `https://vslinkproject.github.io/vslink-thuc-nghiem/`.
3. Tạo **Google Sheet mới cho TN2** nhận dữ liệu: làm theo đầu tệp [`apps-script/Code.gs`](apps-script/Code.gs). Không dùng lại Sheet đợt tháng 10 (script sẽ báo lỗi).
   Tạo thêm **Sheet đồng ý riêng** (có họ tên): làm theo đầu tệp [`apps-script/DongY.gs`](apps-script/DongY.gs), dán link vào `static/cau-hinh.json` → `dong_y_api`. Chỉ người giữ phiếu xem được Sheet này.
4. Dán 2 link Web app vào **Settings → Secrets and variables → Actions → Variables → `GHI_API`** và **`DONG_Y_API`**, rồi chạy lại workflow. Có thể dán thẳng vào `static/cau-hinh.json` (`ghi_api`, `dong_y_api`) cũng được.
5. Lúc build, GitHub Actions tự tải 12 video mẫu về (`npm run tai-video`). Nếu QIPEDC chặn, web dùng thẳng link QIPEDC, nên khi đó cần mở **Kiểm tra sẵn sàng** để tải trước video.

## Trước mỗi ca (Người 2)

1. Mở `…/vslink-thuc-nghiem/quan-tri/` trên từng laptop, đặt tên máy M1–M4.
2. Bấm **Kiểm tra sẵn sàng**: mô hình, MediaPipe, 12 video, Google Sheet và phiếu đồng ý phải đều xanh (phiếu còn chỗ "…" chưa điền thì báo đỏ). Làm bước này khi còn wifi.
3. Mở `…/vslink-thuc-nghiem/` và cho phép camera một lần.
4. Cuối mỗi ngày bấm **Tải CSV** ở trang Quản trị, kể cả khi đã gửi Sheet đủ, để có bản dự phòng.

Mất mạng giữa ca thì không mất dữ liệu: mọi dòng được lưu trong máy trước, có mạng lại thì tự gửi. Trang Quản trị cho biết còn bao nhiêu dòng chưa gửi.

Nếu bạn tham gia muốn dừng, hoặc máy hỏng giữa chừng, bấm **Dừng lượt này (người hướng dẫn)** ở cuối trang và ghi lý do.

## Dữ liệu (mỗi sự kiện một dòng, trang `du_lieu`)

| Cột | Ý nghĩa |
| --- | --- |
| `id` | mã dòng duy nhất (gửi lại không bị trùng); trùng `id` ở trang `keypoint` |
| `ma`, `loai_ma`, `nhom`, `may`, `phien`, `phien_ban` | ai (P/T), nhóm, máy, lượt, bản web |
| `buoc`, `su_kien` | `cau-hinh`, `dong-y`, `nhan-dien`, `ky`, `bi-bo`, `ky-lai`, `bo-qua`, `cau-hoi`, `umux-lite`, `gop-y`, `mo-tu`, `tong-ket-tu`, `ket-thuc-hoc`, `het-nghi`, `tai-lai`, `loi-js`, `ket-thuc`, `dung-giua-chung` |
| `lan`, `bo`, `dieu_kien` | phần học 1/2, bộ A/B, `co-phan-hoi` / `khong-phan-hoi` |
| `tu_i`, `tu`, `chon_i`, `chon`, `dung` | từ được hỏi, đáp án chọn (`-1` = Không biết), đúng/sai |
| `hang`, `p`, `top1`, `top5`, `tu_doan` | kết quả mô hình cho từ được yêu cầu |
| `cau`, `diem` | câu hỏi và điểm 1–7 |
| `ms`, `thoi_luong`, `fps` | thời gian trả lời / thời gian học, độ dài động tác, khung hình/giây |
| `tre_ms` | từ khung cuối của lần ký tới lúc kết luận hiện lên màn hình (ms) |
| `tre_bo_phan_ms` | tới lúc hiện "phần nào khác mẫu" (chỉ có ở điều kiện có phản hồi) |
| `thay_tay` | tỉ lệ khung thấy bàn tay (lấy tay thấy nhiều hơn) |
| `ghi_chu` | chi tiết: lý do bị bỏ, `xu_ly_ms`, tỉ lệ thấy tay trái/phải, bộ phận lệch… |

**Chấm mù (đo chính H1):** `python scripts/xuat_cham_mu.py --du-lieu du_lieu.csv --keypoint keypoint.csv --ra cham_mu` → clip khung xương của mọi lần `ky-lai` (chỉ có tên từ + mã mù), phiếu chấm cho 2 chuyên gia (25% clip cả hai cùng chấm), và tệp khoá `KHOA_MU_khong_gui.csv` (giữ lại). Xem trước vài clip mã T: thêm `--loai T --toi-da 8`.

**Làm sạch:** chỉ giữ `loai_ma = P`; một câu có 2 dòng (F5 đúng lúc trả lời) thì lấy dòng đầu; loại lượt có `dung-giua-chung`; báo cáo số lượt loại.

## Chạy trên máy

```bash
npm install
npm run dev                         # http://localhost:5173
# chạy thử không cần webcam, bước học 45 giây, nghỉ 3 giây:
# http://localhost:5173/?gia-lap=1&nhanh=1
npm test                            # kiểm thử đơn vị
npx playwright test --project=may-tinh   # chạy trọn một lượt bằng "người que"
```
