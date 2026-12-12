# EB3 Status – theo dõi hồ sơ EB3 Other Workers (Unskilled)

Website tĩnh (Vercel) + bot cập nhật dữ liệu hằng ngày (GitHub Actions).

## Tính năng
- **Song ngữ Việt · Anh** (nút VI | EN, nhớ theo từng máy).
- **Tổng quan**: ngày Bảng A (Final Action) và Bảng B (Dates for Filing) kèm giải thích cho người mới, đối chiếu với từng hồ sơ.
- **Hồ sơ của tôi**: chỉ cần Nhãn + Priority Date (Case number không bắt buộc, không dùng Invoice ID), tiến trình 14 bước, **dự báo ngày phỏng vấn dựa trên lịch sử Final Action Date 5 năm**. Dữ liệu lưu trong trình duyệt (localStorage), chuyển máy bằng Xuất/Nhập JSON.
- **Visa Bulletin**: Final Action / Dates for Filing EB3-OW, lịch sử 5 năm, biểu đồ.
- **Lịch phỏng vấn HCMC** và **Lịch duyệt NVC**: thông báo/thời gian xử lý lấy từ travel.state.gov, vn.usembassy.gov.
- **Báo cáo Việt Nam**: PERM certified của người lao động quốc tịch Việt Nam theo hãng, năm, tiểu bang, nghề (DOL PERM Disclosure).
- **Hướng dẫn EB3**: lộ trình, điều người nộp cần theo dõi, rủi ro.

## Cách dữ liệu được cập nhật
- **Trực tiếp, mỗi 5 phút:** trình duyệt gọi `/api/live` (Vercel Function `api/live.js`), hàm này đọc Visa Bulletin mới nhất và các trang NVC / TLSQ HCMC / DOL / USCIS; CDN cache 5 phút nên các trang gốc không bị gọi dồn. Nếu một nguồn không đọc được thì giữ dữ liệu đã có.
- **Hằng ngày (GitHub Actions):** nạp lịch sử Visa Bulletin 5 năm và báo cáo PERM Việt Nam (file DOL quá nặng để chạy mỗi 5 phút).

### Bot hằng ngày (chi tiết)
`.github/workflows/daily-update.yml` chạy `scripts/update.mjs` lúc 05:00 (VN) → ghi `public/data/*.json` → commit → Vercel tự deploy.
Nguồn lỗi thì giữ dữ liệu cũ. **Lần đầu**: GitHub → Actions → *Daily data update* → *Run workflow*.

## Giới hạn cần biết
- CEAC (ceac.state.gov) có captcha → không tự tra trạng thái theo Case/Invoice được; người dùng mở CEAC rồi cập nhật bước.
- Không có nguồn công khai về lịch phỏng vấn từng Case ở HCMC, và DOS không công bố visa cấp theo hãng → dùng thông báo chính thức + PERM certified của DOL làm chỉ báo.
- Bộ phân tích HTML trong `scripts/update.mjs` viết theo cấu trúc trang hiện biết; nếu trang đổi bố cục cần chỉnh lại (xem log của workflow).
- Dữ liệu seed trong `public/data/history.json` (seed:true) là số ước tính, sẽ bị thay khi bot chạy.
- Thời lượng từng bước (`public/data/steps.json`) là ước lượng tham khảo.

## Chạy local
```bash
npm run dev      # http://localhost:3000
npm run update   # chạy bot cập nhật (cần mạng tới các site chính phủ Mỹ)
```

## Cài như app (PWA)
- **Android (Chrome):** mở website → nút **Cài app** (hoặc menu ⋮ → *Cài đặt ứng dụng*).
- **iPhone (Safari):** nút Chia sẻ → **Thêm vào Màn hình chính**.
- Có icon, chạy toàn màn hình, xem lại được khi mất mạng (service worker `public/sw.js`, ưu tiên dữ liệu mới khi có mạng).
- Đưa lên CH Play / App Store là bước riêng (cần bọc bằng Trusted Web Activity / Capacitor và tài khoản nhà phát triển).
