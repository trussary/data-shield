# Báo cáo Kiểm thử E2E & Thống kê Lỗi — DataShield VN

- **Ngày kiểm thử:** 13/12/2026
- **Phạm vi:** Toàn bộ 8 phân hệ + Shell điều hướng + API `/api/scan-url` sau khi đổi tên dự án và gộp mã nguồn
- **Môi trường:** Next.js 15.5.29 (production build), TypeScript `tsc --noEmit` (0 lỗi), Playwright 1.66.0 (Desktop Chrome 1440×900 + Mobile 390×844)
- **Kết quả lần chạy đầu:** **151 kịch bản E2E** — **126 Pass (83.4%)** / **25 Fail (16.6%)** → tổng hợp thành **23 lỗi thực tế** (2 lỗi bị phát hiện trùng ở 2 kịch bản)
- **Kết quả sau khi sửa lỗi:** **151 / 151 Pass (100%)** trong 50.9s — toàn bộ **23/23 lỗi đã được khắc phục và xác minh bằng E2E** (`tsc --noEmit` & `next build` thành công, 0 lỗi).

## Tổng hợp theo phân hệ

| Phân hệ | Trạng thái | Critical | High | Medium | Low | Tổng lỗi |
| --- | --- | :---: | :---: | :---: | :---: | :---: |
| 1. Shell & Điều hướng chung | Ổn định (16/16 pass) | 0 | 0 | 0 | 0 | **0** |
| 2. Tổng quan (Overview) | Có lỗi nhẹ | 0 | 0 | 1 | 0 | **1** |
| 3. Quét website (WebScan) & API | Có lỗi bảo mật | 1 | 0 | 1 | 3 | **5** |
| 4. Hồ sơ DPIA & TIA (A4, DOCX, Chính sách web) | Có lỗi nghiêm trọng | 0 | 2 | 3 | 1 | **6** |
| 5. Hợp đồng & Phụ lục DPA | Có lỗi logic nghiệp vụ | 0 | 2 | 0 | 1 | **3** |
| 6. Sổ cái đồng ý (Consent Vault SHA-256) | Ổn định (100% pass) | 0 | 0 | 0 | 0 | **0** |
| 7. Yêu cầu dữ liệu (DSAR 48h) | Có lỗi bảo mật | 1 | 0 | 0 | 0 | **1** |
| 8. PII Shield cho AI | Có lỗi rò rỉ PII | 0 | 1 | 1 | 0 | **2** |
| 9. Luật sư & vDPO (Marketplace) + Paywall | Có lỗi nghiêm trọng | 0 | 2 | 2 | 1 | **5** |
| **Tổng cộng** | | **2** | **7** | **8** | **6** | **23** |

---

## 1. Shell & Điều hướng chung

**Trạng thái:** Ổn định — **16/16 test pass**, không có lỗi console hay uncaught exception.

- Đã xác minh hoạt động tốt: điều hướng 8 phân hệ desktop & mobile drawer, đổi kịch bản mẫu (preset), tự động lưu/khôi phục `localStorage`, xuất/nhập bản nháp `.JSON` (kèm báo lỗi khi file sai cấu trúc), xuất `.DOCX` từ thanh trên cùng, bật/tắt công tắc mô phỏng Paywall.

---

## 2. Tổng quan (Overview)

### `BUG-OV-01` — Hạn nộp A05 (60 ngày) tính theo ngày cố định bị hardcode thay vì ngày hiện tại
- **Mức độ:** Medium
- **Phát hiện bởi:** `e2e/10-overview-webscan.spec.ts:101`
- **Vị trí mã nguồn:** `lib/compliance-engine.ts:16, 224`
- **Mô tả:** `REFERENCE_TODAY` được gán cứng `new Date("2026-12-12T00:00:00+07:00")` thay vì lấy ngày hiện tại (`new Date()`).
- **Kỳ vọng vs Thực tế:** Ngày 13/12/2026 phải hiển thị `Còn 11 ngày`, nhưng hệ thống luôn hiển thị `Còn 12 ngày` (cố định theo 12/12/2026) và bị lệch 1 ngày so với ngày hiển thị trong phân hệ Chính sách web (`13/12/2026`).
- **Đề xuất sửa:** Tính `today` động theo ngày hiện tại (hoặc cho phép truyền `referenceDate` mặc định `new Date()`) và dùng chung một nguồn ngày cho cả DPIA và Chính sách web.

*Tính năng đã xác minh ổn định:* KPI tổng quan, đồng bộ điểm với DPIA, các nút mở nhanh phân hệ, bấm cột điểm nhảy đúng bước DPIA, tiến trình 5 bước, nút xuất `.DOCX` và chặn Paywall.

---

## 3. Quét website (WebScan) & API `/api/scan-url`

### `BUG-WS-01` — Lỗ hổng SSRF bypass bằng FQDN có dấu chấm cuối (`localhost.`)
- **Mức độ:** Critical (Bảo mật)
- **Phát hiện bởi:** `e2e/10-overview-webscan.spec.ts:515`
- **Vị trí mã nguồn:** `app/api/scan-url/route.ts:4-8`
- **Các bước tái hiện:** Gửi `POST /api/scan-url` với `{ "url": "http://localhost.:3300/" }`.
- **Kỳ vọng vs Thực tế:** Phải chặn và trả về `400`. Thực tế `isDisallowedHostname` không loại bỏ dấu `.` ở cuối hostname nên server **tự fetch chính mình** và trả về `200`.
- **Đề xuất sửa:** Chuẩn hóa `const h = hostname.toLowerCase().trim().replace(/\.+$/, "");` và cân nhắc kiểm tra thêm kết quả phân giải DNS (tránh DNS rebinding / IP nội bộ).

### `BUG-WS-02` — Giao thức không phải HTTP/HTTPS (`ftp://`, `file://`) bị trả `502` thay vì `400`
- **Mức độ:** Medium
- **Phát hiện bởi:** `e2e/10-overview-webscan.spec.ts:521`
- **Vị trí mã nguồn:** `app/api/scan-url/route.ts:45-55`
- **Các bước tái hiện:** Gửi `POST /api/scan-url` với `{ "url": "ftp://example.com/file.txt" }`.
- **Kỳ vọng vs Thực tế:** Phải trả `400` kèm thông báo `"Chỉ hỗ trợ giao thức HTTP/HTTPS."`. Thực tế dòng 45 tự động thêm tiền tố `https://` thành `https://ftp://example.com/file.txt` khiến kiểm tra ở dòng 53 trở thành dead code, sau đó `fetch` thất bại và trả `502`.
- **Đề xuất sửa:** Kiểm tra `/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(rawUrl)` trước khi thêm `https://`; nếu đã có scheme khác `http:`/`https:` thì trả `400` ngay.

### `BUG-WS-03` — Request body không phải JSON hợp lệ trả `502` thay vì `400`
- **Mức độ:** Low
- **Phát hiện bởi:** `e2e/10-overview-webscan.spec.ts:530`
- **Vị trí mã nguồn:** `app/api/scan-url/route.ts:39, 232-240`
- **Kỳ vọng vs Thực tế:** Body hỏng cú pháp JSON (lỗi phía client) phải trả `400`, hiện bị bắt bởi `catch` chung và trả `502`.
- **Đề xuất sửa:** Bọc `await request.json()` trong `try/catch` riêng trả về `NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 })`.

### `BUG-WS-04` — Còn sót tên phân hệ cũ `"WebScan 330"` sau khi đổi tên/gộp dự án
- **Mức độ:** Low (Nhất quán thương hiệu)
- **Phát hiện bởi:** `e2e/10-overview-webscan.spec.ts:372`
- **Vị trí mã nguồn:** `components/modules/WebScanModule.tsx:211`
- **Kỳ vọng vs Thực tế:** Giao diện hiển thị tên thống nhất theo **DataShield VN**, nhưng hiện vẫn ghi `"WebScan 330 — Quét Tuân thủ Website Thực tế"`.
- **Đề xuất sửa:** Đổi tiêu đề sang thương hiệu DataShield VN (VD: `"Quét tuân thủ website thực tế"`).

### `BUG-WS-05` — Thông báo lỗi gợi ý nút `"Quét mẫu"` không tồn tại trên màn hình Quét website
- **Mức độ:** Low (UX sau gộp)
- **Phát hiện bởi:** `e2e/10-overview-webscan.spec.ts:381`
- **Vị trí mã nguồn:** `app/api/scan-url/route.ts:237-238`
- **Kỳ vọng vs Thực tế:** Khi quét lỗi/timeout, API trả thông báo `"Hãy thử Quét mẫu hoặc tải lên package.json."`, nhưng module Quét website không có nút `"Quét mẫu"` (chức năng tải `package.json` nằm ở modal trong bước 3 DPIA).
- **Đề xuất sửa:** Chỉnh lại câu thông báo lỗi cho khớp tính năng hiện có hoặc gắn nút mở nhanh modal quét `package.json`.

*Tính năng đã xác minh ổn định:* Quét website, hiển thị điểm tuân thủ, danh sách tracker/cookie/chính sách, đồng bộ dịch vụ phát hiện sang bước 3 DPIA và nhảy màn hình.

---

## 4. Hồ sơ DPIA & TIA (Khai báo 4 bước, A4, Xuất DOCX/PDF, Rủi ro & Nộp A05, Chính sách web)

### `BUG-DP-01` — Mã nhúng Cookie Banner lỗi cú pháp JS (`SyntaxError`) & tiềm ẩn XSS khi tên DN có dấu `'`
- **Mức độ:** High (Bảo mật / Hỏng chức năng)
- **Phát hiện bởi:** `e2e/20-dpia.spec.ts:730`
- **Vị trí mã nguồn:** `components/PolicyAndBannerStudio.tsx:237` (và tên key/event cũ ở dòng `233, 235, 250-251`)
- **Các bước tái hiện:** Đổi tên doanh nghiệp chứa dấu nháy đơn (VD: `CÔNG TY TNHH L'AMOUR`), mở tab **Chính sách web** → lấy mã nhúng Cookie Banner và chạy thử.
- **Kỳ vọng vs Thực tế:** Mã JS nhúng phải hợp lệ và an toàn. Thực tế nội suy trực tiếp `companyName` vào chuỗi nháy đơn gây `SyntaxError: Unexpected identifier 'AMOUR'` (và cho phép chèn HTML/JS). Ngoài ra mã nhúng vẫn dùng khóa cũ `dpia_vn_consent_v1`, `dpia-cookie-banner`, `dpia-consent-updated`.
- **Đề xuất sửa:** Escape HTML + escape JS (hoặc dùng `JSON.stringify(escapeHtml(companyName.slice(0, 36)))`) và đồng bộ tên khóa sang `datashield_*`.

### `BUG-DP-02` — Xuất `.DOCX` và bản in A4 Mẫu 04 (miễn trừ SME) vẫn dùng tên vDPO cũ thay vì người đại diện pháp luật
- **Mức độ:** High (Sai lệch hồ sơ pháp lý)
- **Phát hiện bởi:** `e2e/20-dpia.spec.ts:550`
- **Vị trí mã nguồn:** `lib/dossier-exporter.ts:455, 777`
- **Các bước tái hiện:** Chọn preset SME miễn trừ DPO (có sẵn `dpo.fullName` của vDPO cũ hoặc chuyển chế độ sang `sme_exempt`), đối chiếu bản xem trước A4 với file `.DOCX` xuất ra.
- **Kỳ vọng vs Thực tế:** Bản xem trước A4 hiển thị đúng đầu mối là người đại diện pháp luật (`Võ Thành Trung`), nhưng file `.DOCX` và trang in A4 lại dùng `state.dpo.fullName || state.company.legalRepName` nên vẫn in tên vDPO cũ.
- **Đề xuất sửa:** Khi `state.dpo.mode === "sme_exempt"`, luôn dùng `state.company.legalRepName` trong cả DOCX và HTML in A4.

### `BUG-DP-03` — Chính sách bảo mật ở chế độ miễn trừ SME vẫn hiển thị email vDPO cũ thay vì email liên hệ DN
- **Mức độ:** Medium (Sai thông tin liên hệ)
- **Phát hiện bởi:** `e2e/20-dpia.spec.ts:680`
- **Vị trí mã nguồn:** `components/PolicyAndBannerStudio.tsx:147, 211, 427`
- **Kỳ vọng vs Thực tế:** Ở chế độ `sme_exempt`, mục 5 Chính sách bảo mật (cả bản xem trước, Markdown và HTML) phải hiển thị `state.company.contactEmail` (VD: `legal@kidomart.vn`), nhưng hiện dùng `state.dpo.email || state.company.contactEmail` nên vẫn in `vdpo-kidomart@datashield.vn`.
- **Đề xuất sửa:** Dùng chung biến `contactEmail = state.dpo.mode === "sme_exempt" ? state.company.contactEmail : (state.dpo.email || state.company.contactEmail)` cho cả 3 nơi.

### `BUG-DP-04` — Ngày cập nhật Chính sách bảo mật bị hardcode `"2026-12-13"` và lệch với ngày lập hồ sơ A4
- **Mức độ:** Medium
- **Phát hiện bởi:** `e2e/20-dpia.spec.ts:672`
- **Vị trí mã nguồn:** `components/PolicyAndBannerStudio.tsx:63`
- **Kỳ vọng vs Thực tế:** Ngày cập nhật chính sách phải khớp ngày lập hồ sơ A4 và phản ánh ngày hiện tại, không hardcode `"2026-12-13"` trong khi `compliance-engine.ts` hardcode `"2026-12-12"`.
- **Đề xuất sửa:** Dùng `new Date()` (hoặc helper dùng chung) ở cả hai nơi.

### `BUG-DP-05` — Checklist nộp A05 giữ nguyên trạng thái "đã hoàn tất" bước 1 dù hồ sơ quay lại thiếu trường bắt buộc
- **Mức độ:** Medium (Sai logic nghiệp vụ)
- **Phát hiện bởi:** `e2e/20-dpia.spec.ts:486`
- **Vị trí mã nguồn:** `components/SubmissionGuidePanel.tsx:48-71`
- **Các bước tái hiện:** Đánh dấu xong bước 1 trong tab **Rủi ro & nộp A05**, sau đó xóa trống tên doanh nghiệp ở bước 1 khai báo.
- **Kỳ vọng vs Thực tế:** Khi `evaluation.missingFields.length > 0`, bước 1 không được tính là đã hoàn thành (`0/5`). Thực tế checklist vẫn giữ `1/5` từ `localStorage`.
- **Đề xuất sửa:** Tự động vô hiệu hóa / bỏ tính bước 1 trong tiến độ khi `evaluation.missingFields.length > 0`.

### `BUG-DP-06` — Toast Modal Quét tự động Tech Stack báo sai số dịch vụ thực sự được thêm mới
- **Mức độ:** Low (UI/UX)
- **Phát hiện bởi:** `e2e/10-overview-webscan.spec.ts:447` và `e2e/20-dpia.spec.ts:317`
- **Vị trí mã nguồn:** `components/QuestionnairePane.tsx:1817-1822` (tương tự `components/DataShieldApp.tsx:288`)
- **Các bước tái hiện:** Mở modal **Quét tự động** từ Bước 3 (Tech Stack), dùng mẫu `package.json` phát hiện 7 dịch vụ trong đó 5 dịch vụ đã có sẵn, bấm **Áp dụng 7 dịch vụ**.
- **Kỳ vọng vs Thực tế:** Chỉ thêm mới 2 dịch vụ, toast nên báo `"Đã đồng bộ 2 dịch vụ..."` (hoặc phân tách mới/tổng), nhưng hiện luôn báo `ids.length` (`7`).
- **Đề xuất sửa:** Tính `addedCount = ids.filter((id) => !state.selectedVendorIds.includes(id)).length` trước khi gọi `onNotify`.

*Tính năng đã xác minh ổn định:* Chuyển đổi 4 bước khai báo, cập nhật điểm & preview A4 theo thời gian thực, chip báo thiếu trường nhảy đúng bước, thêm nhà cung cấp tùy chỉnh, Sơ đồ luồng dữ liệu, tải file `.DOCX`, mở cửa sổ in A4, thêm biện pháp bảo mật từ tab Rủi ro, sao chép Markdown/HTML chính sách.

---

## 5. Hợp đồng & Phụ lục DPA

### `BUG-DPA-01` — Áp dụng toàn bộ câu chữ gợi ý của chính hệ thống vẫn bị gắn cờ rủi ro (không đạt `"An toàn ký kết"`)
- **Mức độ:** High (Lỗi logic cốt lõi)
- **Phát hiện bởi:** `e2e/30-ops-contract.spec.ts:166`
- **Vị trí mã nguồn:** `lib/dpa-contract-analyzer.ts:24, 78`
- **Các bước tái hiện:** Dán toàn bộ các điều khoản `fairClauseSuggestion` mà công cụ gợi ý vào ô nội dung hợp đồng.
- **Kỳ vọng vs Thực tế:** Hợp đồng phải đạt `"An toàn ký kết"` (100/100). Thực tế câu gợi ý xóa dữ liệu ở dòng 78 có cụm `"Trong vòng 30 ngày kể từ ngày chấm dứt Hợp đồng..."`, bị regex `hasSlowNotice` ở dòng 24 (`/7\s*ngày|14\s*ngày|30\s*ngày|khi thuận tiện/i`) khớp trên toàn văn bản và báo nhầm là **Bẫy thời hạn báo sự cố chậm**!
- **Đề xuất sửa:** Giới hạn regex `hasSlowNotice` chỉ khớp trong phạm vi câu/đoạn nói về thông báo sự cố (VD: kiểm tra gần từ khóa `thông báo|sự cố|rò rỉ`).

### `BUG-DPA-02` — Bỏ sót cảnh báo thiếu điều khoản báo sự cố 24–48h nếu văn bản chỉ nhắc từ `"rò rỉ dữ liệu"`
- **Mức độ:** High (False negative pháp lý)
- **Phát hiện bởi:** `e2e/30-ops-contract.spec.ts:175`
- **Vị trí mã nguồn:** `lib/dpa-contract-analyzer.ts:20-23`
- **Các bước tái hiện:** Nhập hợp đồng chỉ có câu `"Điều 4. Bên B không chịu trách nhiệm đối với thiệt hại do rò rỉ dữ liệu."` (không hề có cam kết thông báo sự cố).
- **Kỳ vọng vs Thực tế:** Phải cảnh báo `"Thiếu điều khoản thông báo rò rỉ dữ liệu trong 24–48 giờ"`. Thực tế dòng 23 có điều kiện `|| text.includes("rò rỉ dữ liệu")` nên đánh dấu `severity: "ok"`.
- **Đề xuất sửa:** Bỏ nhánh `text.includes("rò rỉ dữ liệu")` đứng độc lập; yêu cầu có cam kết thông báo kèm mốc thời gian hợp lệ (≤ 72 giờ / 24–48 giờ).

### `BUG-DPA-03` — Còn sót tên thương hiệu cũ `"HopDongShield"` sau khi gộp dự án
- **Mức độ:** Low (Nhất quán thương hiệu)
- **Phát hiện bởi:** `e2e/30-ops-contract.spec.ts:205`
- **Vị trí mã nguồn:** `components/modules/DpaContractModule.tsx:70`
- **Kỳ vọng vs Thực tế:** Không còn xuất hiện tên `"HopDongShield"`, hiện tiêu đề vẫn hiển thị `"HopDongShield — Dò Bẫy Hợp đồng & Phụ lục DPA"`.
- **Đề xuất sửa:** Đổi sang tiêu đề thống nhất của DataShield VN (VD: `"Rà soát Hợp đồng & Phụ lục DPA"`).

*Tính năng đã xác minh ổn định:* Nạp DPA mẫu nhiều bẫy, tính điểm rủi ro, gợi ý đàm phán, đồng bộ biện pháp bảo vệ sang Mẫu 02 DPIA.

---

## 6. Sổ cái đồng ý (Consent Vault SHA-256)

**Trạng thái:** Ổn định — **100% test pass**.

- Đã xác minh hoạt động tốt: Khởi tạo 2 biên nhận mẫu với chuỗi băm SHA-256 hợp lệ (đã kiểm chứng lại bằng `node:crypto`), ghi nhận biên nhận mới nối đúng `previousHash`, kiểm tra toàn vẹn chuỗi băm, đồng bộ biện pháp vào DPIA và cập nhật badge trên sidebar/header.

---

## 7. Yêu cầu dữ liệu (DSAR — Hạn 48 giờ)

### `BUG-DS-01` — Lỗ hổng XSS khi xuất/in Biên bản xác nhận hoàn tất yêu cầu DSAR
- **Mức độ:** Critical (Bảo mật — XSS)
- **Phát hiện bởi:** `e2e/30-ops-contract.spec.ts:404`
- **Vị trí mã nguồn:** `components/modules/DsarDeskModule.tsx:85-100`
- **Các bước tái hiện:** Tạo yêu cầu DSAR với tên người yêu cầu hoặc ghi chú chứa HTML/script (VD: `<img id="inj" src=x onerror="window.__xss=1">`), sau đó bấm in Biên bản xác nhận.
- **Kỳ vọng vs Thực tế:** Dữ liệu phải được escape thành text thuần. Thực tế `win.document.write(...)` nội suy trực tiếp `state.company.companyName`, `ticket.requesterName`, `ticket.requesterEmail`, `ticket.note` nên thẻ `<img id="inj">` được render và thực thi script trên cửa sổ popup.
- **Đề xuất sửa:** Tạo hàm `escapeHtml()` và bọc toàn bộ trường dữ liệu động trước khi đưa vào `win.document.write(...)`.

*Tính năng đã xác minh ổn định:* Tạo ticket mới (SLA 48h), lọc/đổi trạng thái ticket, cập nhật số lượng yêu cầu mở trên badge sidebar và header.

---

## 8. PII Shield cho AI

### `BUG-PII-01` — Không che được số điện thoại định dạng 4-3-3 (`0908 412 890`, `0987.654.321`), làm rò rỉ PII ngay trên dữ liệu mẫu
- **Mức độ:** High (Rò rỉ PII — sai lệch cam kết "0 PII rò rỉ")
- **Phát hiện bởi:** `e2e/30-ops-contract.spec.ts:444` và `e2e/30-ops-contract.spec.ts:449`
- **Vị trí mã nguồn:** `lib/vn-pii-masker.ts:53` (dữ liệu mẫu tại dòng `132`)
- **Các bước tái hiện:** Mở phân hệ **PII Shield cho AI** với đoạn prompt mẫu mặc định chứa `SĐT: 0908 412 890` hoặc nhập `Gọi 0912 345 678 hoặc 0987.654.321`.
- **Kỳ vọng vs Thực tế:** Tất cả SĐT VN 10 số dạng 4-3-3 hoặc 3-3-4 có khoảng trắng/dấu chấm/gạch ngang đều phải bị che thành `[VN_PHONE_01]`. Thực tế regex hiện tại `/(?:\+84|0)(?:3|5|7|8|9)[0-9]{1}[\s.-]?[0-9]{3}[\s.-]?[0-9]{4}\b/g` chỉ bắt dạng 3-3-4, bỏ lọt toàn bộ dạng 4-3-3 (kể cả SĐT `0908 412 890` ngay trong prompt mẫu!).
- **Đề xuất sửa:** Sửa regex hỗ trợ cả 3-3-4 và 4-3-3 (VD: `/(?:\+84|0)(?:3|5|7|8|9)(?:[0-9][\s.-]?[0-9]{3}[\s.-]?[0-9]{4}|[0-9]{2}[\s.-]?[0-9]{3}[\s.-]?[0-9]{3})\b/g`).

### `BUG-PII-02` — Mã số thuế 10 chữ số bị nhận nhầm thành Số điện thoại (`[VN_PHONE_01]`)
- **Mức độ:** Medium (Phân loại sai)
- **Phát hiện bởi:** `e2e/30-ops-contract.spec.ts:454`
- **Vị trí mã nguồn:** `lib/vn-pii-masker.ts:49-66`
- **Các bước tái hiện:** Nhập `MST: 0318456291` (hoặc dùng prompt mẫu dòng 135).
- **Kỳ vọng vs Thực tế:** Phải che thành `MST: [VN_MST_01]`. Thực tế vì luật `VN_PHONE` chạy trước `VN_MST`, chuỗi 10 số bắt đầu bằng `03` bị khớp `VN_PHONE` trước và biến thành `MST: [VN_PHONE_01]`.
- **Đề xuất sửa:** Đưa luật `VN_MST` (có ngữ cảnh tiền tố `MST`/`Mã số thuế`) lên trước `VN_PHONE` trong mảng `PII_RULES`.

*Tính năng đã xác minh ổn định:* Che CCCD 12 số, email, số tài khoản/thẻ ngân hàng, API key (`sk-proj-...`), khôi phục (unmask) vòng tròn, đồng bộ biện pháp sang DPIA.

---

## 9. Luật sư & vDPO (Marketplace) + Thanh toán (Paywall VietQR)

### `BUG-MK-01` — Ký duyệt hồ sơ của doanh nghiệp KHÁC lại gắn dấu thẩm định luật sư lên hồ sơ DPIA của người dùng
- **Mức độ:** High (Sai toàn vẹn dữ liệu pháp lý)
- **Phát hiện bởi:** `e2e/40-marketplace-paywall.spec.ts:224`
- **Vị trí mã nguồn:** `components/DataShieldApp.tsx:340-356`
- **Các bước tái hiện:** Mở tab **Luật sư / DPO**, chọn một hồ sơ mẫu của doanh nghiệp khác trong `INITIAL_EXPERT_QUEUE` (VD: doanh nghiệp do `ThS. Trần Thu Hà` phụ trách) và bấm ký duyệt, sau đó quay lại xem bản A4 DPIA của người dùng.
- **Kỳ vọng vs Thực tế:** Hồ sơ DPIA hiện tại của người dùng không được gắn dấu `"Đã thẩm định pháp lý: ThS. Trần Thu Hà"`. Thực tế `handleSignOffCase` luôn gọi `setLawyerApprovedBy(target.assignedExpert)` mà không kiểm tra `target` có phải hồ sơ của doanh nghiệp đang mở hay không.
- **Đề xuất sửa:** Chỉ gọi `setLawyerApprovedBy(target.assignedExpert)` khi `target.companyName === dossierState.company.companyName` (hoặc gắn cờ `isCurrentSession: true` khi tạo case).

### `BUG-MK-02` — Bật Paywall và thanh toán gói Tier 2/3 bị mất lựa chọn chuyên gia (luôn gán cứng `"LS. Nguyễn Minh Quân"`)
- **Mức độ:** High (Sai luồng thanh toán & điều phối)
- **Phát hiện bởi:** `e2e/40-marketplace-paywall.spec.ts:366`
- **Vị trí mã nguồn:** `components/DataShieldApp.tsx:359-372`, `components/MarketplaceWorkspace.tsx:88-92`
- **Các bước tái hiện:** Bật công tắc **Mô phỏng paywall**, vào **Luật sư & vDPO**, chọn chuyên gia thứ 2 (`ThS. Trần Thu Hà`), bấm gửi hồ sơ gói Tier 2/3 → xác nhận thanh toán trong modal Paywall.
- **Kỳ vọng vs Thực tế:** Hồ sơ tạo ra phải gán cho `ThS. Trần Thu Hà`. Thực tế `handlePaymentConfirmed` hardcode `"LS. Nguyễn Minh Quân"` ở dòng 367.
- **Đề xuất sửa:** Lưu `pendingExpertName` khi mở Paywall từ `MarketplaceWorkspace` và truyền vào `handleEscalateToExpert` trong `handlePaymentConfirmed`.

### `BUG-MK-03` — Gửi hồ sơ mới rồi chuyển sang tab `"Luật sư / DPO"` không tự động chọn hồ sơ vừa gửi
- **Mức độ:** Medium (UX)
- **Phát hiện bởi:** `e2e/40-marketplace-paywall.spec.ts:143`
- **Vị trí mã nguồn:** `components/MarketplaceWorkspace.tsx:78-83`
- **Kỳ vọng vs Thực tế:** Khi có hồ sơ mới đẩy lên đầu `queue`, màn hình Luật sư nên tự chọn hồ sơ mới nhất. Thực tế `useEffect` chỉ đổi `selectedCaseId` khi ID cũ biến mất khỏi `queue`.
- **Đề xuất sửa:** Theo dõi độ dài hoặc ID đầu mảng `queue[0]?.id` (khi tăng/đổi ID đầu mới) để tự động gọi `setSelectedCaseId(queue[0].id)`.

### `BUG-MK-04` — Đồng hồ SLA 24h của hồ sơ mới gửi bị trừ sẵn thời gian người dùng đã ở trang Marketplace
- **Mức độ:** Medium (Sai tính toán SLA)
- **Phát hiện bởi:** `e2e/40-marketplace-paywall.spec.ts:152`
- **Vị trí mã nguồn:** `components/MarketplaceWorkspace.tsx:67, 382, 452`
- **Kỳ vọng vs Thực tế:** Hồ sơ mới gửi phải bắt đầu ở mốc `~24:00:00` (`86390s`). Thực tế `item.slaSecondsRemaining - tickOffset` dùng chung 1 biến `tickOffset` đếm từ lúc mount component, nên nếu người dùng đứng ở trang 12 giây rồi mới gửi, hồ sơ mới bị hụt ngay 12 giây.
- **Đề xuất sửa:** Lưu mốc thời gian đích `slaDeadlineMs = Date.now() + slaSecondsRemaining * 1000` trên từng `ExpertQueueItem` và tính `Math.max(0, Math.floor((item.slaDeadlineMs - now) / 1000))`.

### `BUG-MK-05` — Đồng hồ SLA bị reset về mốc ban đầu khi chuyển sang phân hệ khác rồi quay lại Marketplace
- **Mức độ:** Low (State bị mất khi unmount)
- **Phát hiện bởi:** `e2e/40-marketplace-paywall.spec.ts:163`
- **Vị trí mã nguồn:** `components/MarketplaceWorkspace.tsx:67`
- **Kỳ vọng vs Thực tế:** Đồng hồ đếm ngược SLA phải tiếp tục giảm khi rời và quay lại trang. Thực tế `tickOffset` là local state nên reset về `0` mỗi lần `MarketplaceWorkspace` mount lại.
- **Đề xuất sửa:** Giải quyết đồng thời khi áp dụng `slaDeadlineMs` ở `BUG-MK-04` (lưu trong `expertQueue` ở `DataShieldApp`).

*Tính năng đã xác minh ổn định:* Duyệt / redline từng điều khoản kèm ghi chú, cập nhật badge số hồ sơ đang mở trên sidebar & header, modal Paywall (hiển thị 3 gói, đóng bằng Esc/nút đóng/overlay, accessibility `role="dialog"`, bật lại Paywall reset trạng thái mở khóa, gói `self_serve` tự tải `.DOCX`).

---

## Thứ tự ưu tiên khuyến nghị xử lý

1. **Khẩn cấp (Critical — Bảo mật):**
   - `BUG-WS-01`: Vá SSRF `localhost.` trong `app/api/scan-url/route.ts`
   - `BUG-DS-01`: Escape HTML trong `components/modules/DsarDeskModule.tsx` trước khi `document.write`
2. **Ưu tiên cao (High — Logic nghiệp vụ & Rò rỉ PII):**
   - `BUG-PII-01` & `BUG-PII-02`: Sửa regex SĐT 4-3-3 và thứ tự ưu tiên MST trong `lib/vn-pii-masker.ts`
   - `BUG-DP-01`: Escape tên doanh nghiệp trong mã nhúng Cookie Banner (`PolicyAndBannerStudio.tsx`)
   - `BUG-DP-02`: Sửa đầu mối Mẫu 04 chế độ miễn trừ SME khi xuất `.DOCX` / in A4 (`lib/dossier-exporter.ts`)
   - `BUG-DPA-01` & `BUG-DPA-02`: Sửa logic regex rò rỉ dữ liệu & mốc 30 ngày trong `lib/dpa-contract-analyzer.ts`
   - `BUG-MK-01` & `BUG-MK-02`: Kiểm tra đúng doanh nghiệp khi ký duyệt & giữ đúng chuyên gia đã chọn qua Paywall (`DataShieldApp.tsx`)
3. **Ưu tiên trung bình / thấp (Medium & Low — Dọn dẹp sau đổi tên & UX):**
   - Bỏ hardcode ngày (`BUG-OV-01`, `BUG-DP-04`), dọn tên thương hiệu cũ `"WebScan 330"` (`BUG-WS-04`), `"HopDongShield"` (`BUG-DPA-03`), khóa `dpia_vn_consent_v1` (`BUG-DP-01`), sửa thông báo lỗi/toast và đồng hồ SLA (`BUG-WS-02/03/05`, `BUG-DP-03/05/06`, `BUG-MK-03/04/05`).
