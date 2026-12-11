# 11A5 — Những ngày mình đã ở đây

Website React/Vite dành cho lớp 11A5, triển khai trên Netlify và dùng Supabase để xác thực, lưu hồ sơ, ảnh đại diện/ảnh bìa.

## 1. Tạo Supabase
1. Tạo project tại https://supabase.com.
2. Vào **SQL Editor → New query**, dán toàn bộ `supabase-schema.sql` rồi Run.
3. Vào **Project Settings → API** và lấy `Project URL` cùng `anon/public key`.
4. Vào **Authentication → Providers → Email** và tắt **Confirm email**. Website dùng tên đăng nhập thay cho email thật; email nội bộ được tạo tự động theo dạng `ten-dang-nhap@members.11a5.school`. Không bật xác minh email vì đây không phải hộp thư thật.
5. Không chia sẻ `service_role` key. Website chỉ sử dụng anon key và được bảo vệ bằng Row Level Security.

## 2. Đưa lên Netlify
1. Đẩy toàn bộ thư mục này lên một GitHub repository.
2. Trong Netlify chọn **Add new site → Import an existing project**, kết nối repository.
3. Build command: `npm run build`; Publish directory: `dist` (đã khai báo trong `netlify.toml`).
4. Trong **Site configuration → Environment variables**, thêm:
   - `VITE_SUPABASE_URL` = Project URL của Supabase
   - `VITE_SUPABASE_ANON_KEY` = anon/public key của Supabase
   - `CLASS_GATE_PASSWORD` = `11a5aurafarm`
5. Deploy lại sau khi thêm biến môi trường.

## 3. Chức năng
- Cổng mật khẩu chung được xác minh bằng Netlify Function; mật khẩu không nằm trong mã frontend.
- Đăng ký/đăng nhập bằng tên tài khoản và mật khẩu (tối thiểu 6 ký tự).
- Mỗi thành viên chỉ được insert/update hồ sơ có `id` trùng với `auth.uid()`.
- Thành viên đã đăng nhập có thể xem danh sách và hồ sơ công khai của lớp; không thể sửa hồ sơ người khác.
- Upload ảnh đại diện và ảnh bìa vào bucket `class-photos`; ảnh được cập nhật preview ngay và lưu khi bấm **Lưu hồ sơ**.
- Màu nhấn được lấy gần đúng từ ảnh bìa/ảnh đại diện. Một số ảnh từ nguồn ngoài có thể không đọc được pixel do giới hạn CORS; ảnh vẫn hiển thị bình thường.

## Lưu ý quan trọng
- Mật khẩu cổng lớp là mật khẩu chung, chỉ là lớp cửa vào; không thay thế tài khoản cá nhân. Thành viên cần giữ kín mật khẩu tài khoản.
- Hồ sơ trong danh sách lớp được hiển thị cho mọi tài khoản đã đăng nhập. Không đưa thông tin nhạy cảm (số điện thoại, địa chỉ nhà, mật khẩu...) vào hồ sơ.
- Để đổi mật khẩu cổng, đổi biến `CLASS_GATE_PASSWORD` trong Netlify rồi deploy lại.
- Tính năng nhạc hiện lưu tên bài hát, nghệ sĩ và link Spotify/YouTube do thành viên tự nhập; trình duyệt mở link để nghe, không tự phát nhạc.
