# 11A5 — Những ngày mình đã ở đây

Website React/Vite dành cho lớp 11A5, triển khai trên Netlify và dùng Supabase để xác thực, lưu hồ sơ, ảnh đại diện/ảnh bìa.

## 1. Tạo Supabase
1. Tạo project tại https://supabase.com.
2. Vào **SQL Editor → New query**, dán toàn bộ `supabase-schema.sql` rồi Run.
3. Vào **Project Settings → API** và lấy `Project URL` cùng `anon/public key`.
4. Trong Supabase Auth, bật nhà cung cấp **Email**, cho phép đăng ký, tắt **Confirm email** và không yêu cầu thành phần ký tự đặc biệt trong mật khẩu. Website chỉ hỏi tên đăng nhập và mật khẩu; địa chỉ nội bộ không phải hộp thư thật. Cách ánh xạ tên cũ vẫn giữ nguyên, và tên mới phân biệt dấu nhưng không phân biệt chữ hoa/chữ thường.
5. Không chia sẻ `service_role` key. Website chỉ sử dụng anon key và được bảo vệ bằng Row Level Security.

## 2. Đưa lên Netlify
1. Đẩy toàn bộ thư mục này lên một GitHub repository.
2. Trong Netlify chọn **Add new site → Import an existing project**, kết nối repository.
3. Build command: `npm run build`; Publish directory: `dist` (đã khai báo trong `netlify.toml`).
4. Trong **Site configuration → Environment variables**, thêm:
   - `VITE_SUPABASE_URL` = Project URL của Supabase
   - `VITE_SUPABASE_ANON_KEY` = anon/public key của Supabase
   - `CLASS_GATE_PASSWORD` = mật khẩu chung của lớp (chỉ đặt ở môi trường Functions, không đưa vào mã nguồn)
5. Deploy lại sau khi thêm biến môi trường.

## 3. Chức năng
- Cổng mật khẩu chung được xác minh bằng Netlify Function; mật khẩu không nằm trong mã frontend.
- Đăng ký/đăng nhập bằng tên tài khoản và mật khẩu. Supabase đặt độ dài tối thiểu và xử lý băm mật khẩu; giao diện không thêm quy tắc về thành phần ký tự.
- Mỗi thành viên chỉ được insert/update hồ sơ có `id` trùng với `auth.uid()`.
- Thành viên đã đăng nhập có thể xem danh sách và hồ sơ công khai của lớp; không thể sửa hồ sơ người khác.
- Upload ảnh đại diện và ảnh bìa vào bucket `class-photos`; ảnh được cập nhật preview ngay và lưu khi bấm **Lưu hồ sơ**.
- Màu nhấn được lấy gần đúng từ ảnh bìa/ảnh đại diện. Một số ảnh từ nguồn ngoài có thể không đọc được pixel do giới hạn CORS; ảnh vẫn hiển thị bình thường.

## Lưu ý quan trọng
- Mật khẩu cổng lớp là mật khẩu chung, chỉ là lớp cửa vào; không thay thế tài khoản cá nhân. Thành viên cần giữ kín mật khẩu tài khoản.
- Hồ sơ trong danh sách lớp được hiển thị cho mọi tài khoản đã đăng nhập. Không đưa thông tin nhạy cảm (số điện thoại, địa chỉ nhà, mật khẩu...) vào hồ sơ.
- Để đổi mật khẩu cổng, đổi biến `CLASS_GATE_PASSWORD` trong Netlify rồi deploy lại.
- Tính năng nhạc lưu tên bài hát, nghệ sĩ và link do thành viên tự nhập; Spotify, YouTube, SoundCloud và Apple Music có trình phát nhúng. Người nghe cần bấm phát theo chính sách trình duyệt; các link khác vẫn mở ngoài website.

## Việc cần chủ project Supabase thực hiện (không làm được từ Netlify)
Kiểm tra cấu hình Auth công khai của project hiện tại cho thấy **Confirm email đang BẬT**. Vì tên đăng nhập được ánh xạ sang địa chỉ nội bộ `@members.11a5.school` (không phải hộp thư thật), tài khoản mới không thể xác nhận nên website tạm đóng đăng ký và mở sẵn tab Đăng nhập. Thành viên cũ đã được xác nhận vẫn đăng nhập bình thường; hồ sơ và ảnh không bị ảnh hưởng.

Netlify không thể đổi thiết lập này: nó chỉ chỉnh được trong Supabase Dashboard (hoặc Management API) bởi tài khoản có quyền **Owner/Administrator** của project. Không cần tạo project mới, không cần chạy SQL, không đụng tới bảng hay RLS.

Các bước tối thiểu cho chủ project:
1. Supabase Dashboard → chọn project hiện tại → **Authentication → Sign In / Providers** (bản cũ: Providers → Email).
2. Giữ **Email** ở trạng thái bật, giữ **Allow new users to sign up** bật.
3. Tắt **Confirm email** → **Save**.
4. (Tùy chọn) Nếu có tài khoản được tạo khi Confirm email còn bật, vào **Authentication → Users**, mở người đó và chọn **Confirm email**, hoặc xóa riêng tài khoản chưa xác nhận đó để tên được đăng ký lại.

Không cần deploy lại Netlify: website đọc thiết lập này mỗi lần mở trang đăng ký. Chính sách mật khẩu hiện tại là tối thiểu 6 ký tự, không bắt buộc thành phần ký tự (mật khẩu như `gaucanngau` hợp lệ).
