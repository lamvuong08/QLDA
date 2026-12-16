# Frontend – Mộc An Spa Web

**Phụ trách:** TV3 Đỗ Đặng Lâm Vương – **Tech Lead kiêm Frontend + UI/UX**; điều phối kỹ thuật, review, quy ước code và tích hợp FE/BE cùng TV2/TV4. TV4 hỗ trợ quản trị tài khoản, tích hợp API.

Frontend sử dụng React + TypeScript và Vite. Trang chủ dùng các thành phần Astryx, CSS tùy chỉnh theo thông số Figma và font Inter được lưu cùng ứng dụng. TV4 phụ trách khung/chốt công nghệ theo WBS Excel 1.3.3.5, phối hợp TV3 (Tech Lead) và TV2.

## Chạy giao diện

Sử dụng Node.js 22.20 trở lên:

```powershell
cd frontend
npm ci
npm run dev
```

Mở địa chỉ local mà Vite in ra (mặc định http://127.0.0.1:5173). Chạy `npm run build` để kiểm tra TypeScript và tạo bản production trong `dist/`; `npm run preview` để xem bản build.

## Trang chủ đã triển khai

- Màn hình **C01 / QLDA-10**, node `1:21` trong [Figma An Mộc Spa](https://www.figma.com/design/8zkVASSL8xCBxfik33sgG0/?node-id=1-21).
- Gồm header, hero, điểm nhấn, giới thiệu, dịch vụ, gói liệu trình, trải nghiệm, quy trình đặt lịch, FAQ và footer.
- Bản desktop ban đầu đối chiếu frame 1440 × 3767. Footer, phần trải nghiệm và quy trình đặt lịch đã được cải thiện theo yêu cầu riêng; bố cục tự điều chỉnh trên tablet/mobile và có menu thu gọn.
- Ảnh gốc Figma tại `src/assets/home/`; nội dung hiển thị tại `src/features/home/content.ts`; trang tại `src/pages/HomePage.tsx`; màu sắc/khoảng cách tại `src/styles/home.css`.
- Liên kết dịch vụ dẫn đến danh mục riêng; nút xem chi tiết dẫn đến dịch vụ tương ứng. Menu và nút xem gói liệu trình dẫn đến trang gói riêng. Đăng nhập dẫn đến giao diện tài khoản; đặt lịch mở thông báo chờ triển khai. Dữ liệu đang là dữ liệu minh họa theo thiết kế; chưa gọi API và không cần chạy backend.

## Danh mục và chi tiết dịch vụ

- `/dich-vu`: danh mục dịch vụ QLDA-14, tham chiếu C02 / M02 và cải thiện UI/UX theo yêu cầu. Ô tìm kiếm có placeholder “Tìm kiếm dịch vụ...”, hỗ trợ tên có/không dấu, không phân biệt hoa/thường và có nút xóa riêng.
- `/dich-vu/massage`, `/dich-vu/cham-soc-da`, `/dich-vu/goi-duong-sinh`: chi tiết dùng bố cục C03 / M03. Figma cung cấp nội dung chi tiết massage; hai dịch vụ còn lại chỉ dùng tên, nhóm, giá và thời lượng đã có, không tự thêm cam kết liệu trình.
- Header, footer và thông báo chức năng dùng chung. Các nút khám phá và chi tiết trên trang chủ đã dẫn đến trang tương ứng. Đăng nhập dẫn đến giao diện tài khoản; đặt lịch vẫn mở thông báo chờ triển khai, không gọi API.
- Danh mục được lấy từ dữ liệu dịch vụ: Tất cả, Massage, Chăm sóc da, Dưỡng sinh. Bộ lọc nâng cao mặc định đóng, giữ điều kiện đã áp dụng khi thu gọn, hiển thị số điều kiện và tóm tắt giá theo định dạng Việt Nam. Giá/thời lượng phải là số nguyên không âm và khoảng từ/đến hợp lệ; thông báo lỗi gắn với từng input.
- Card hiển thị danh mục, thời lượng có icon đồng hồ, giá và CTA thẳng hàng; bố cục 3/2/1 cột theo desktop/tablet/mobile. Mục Dịch vụ active trên danh sách và chi tiết. Footer dùng chung với trang chủ.
- Chi tiết hiển thị tên, ảnh, mô tả mẫu, giá, danh mục, thời lượng và liên kết về danh sách trên mọi kích thước. Dữ liệu đồng bộ tại `src/features/catalog/data.ts`, kiểu `SpaService` có thể dùng làm đầu ra cho API adapter sau này. Chưa có tải bất đồng bộ nên không giả lập loading/error hoặc thêm timeout.
- Khi deploy, cấu hình static host trả về `index.html` cho đường dẫn frontend chưa trùng file tĩnh để mở trực tiếp và tải lại trang chi tiết. Không cần thay đổi backend API.
- Chạy `npm test` để kiểm tra tìm kiếm/lọc/validation/định dạng tiền bằng Node.js tích hợp sẵn; `npx tsc --noEmit` để kiểm tra kiểu; `npm run build` để kiểm tra TypeScript cùng bản production. Dự án hiện chưa cấu hình lint.

## Danh sách và chi tiết gói liệu trình

- `/goi-lieu-trinh`: 3 gói An nhiên, Rạng rỡ, Thư thái theo thiết kế C04 / M04, kèm footer dùng chung. Desktop 3 cột, tablet 2 cột, mobile 1 cột.
- `/goi-lieu-trinh/an-nhien`, `/goi-lieu-trinh/rang-ro`, `/goi-lieu-trinh/thu-thai`: chi tiết theo bố cục C05 / M20. Figma có mẫu chi tiết riêng cho An nhiên; hai gói còn lại dùng cùng bố cục và thông tin đã được cung cấp.
- Chỉ An nhiên có thời hạn **minh họa 90 ngày**. Thời hạn của Rạng rỡ và Thư thái chưa được xác định, hiển thị thông báo chờ cập nhật; không suy ra thời hạn từ gói khác.
- Dữ liệu tại `src/features/packages/data.ts`, dùng chung cho trang chủ và trang gói. Ảnh tái sử dụng tại `src/assets/home/` đã đối chiếu trùng với tài nguyên Figma.
- Nút mua gói mở thông báo chờ triển khai. Chưa tạo đơn, chưa triển khai thanh toán, không thu tiền và không gọi API.
- Trang gói có trường hợp không tìm thấy mã gói và liên kết quay lại danh sách. Menu giữ kiểu chữ thông thường, không thêm nền active như yêu cầu giao diện hiện tại.

## Đăng nhập, đăng ký và hồ sơ cá nhân

- `/dang-nhap`, `/dang-ky`, `/ho-so`: giao diện theo C07/C06/C09 và M05/M06/M18 trong Figma; form căn giữa trên desktop, bản mobile có header gọn và các nhãn tương ứng. Dùng chung footer với các trang đã có.
- Trường nhập có nhãn, lỗi riêng, focus vào trường lỗi đầu tiên và nút hiện/ẩn mật khẩu. Validation frontend kiểm tra email, số điện thoại, mật khẩu đăng ký tối thiểu 8 ký tự và xác nhận khớp. Quy tắc chính thức cần thống nhất với hợp đồng API khi tích hợp backend.
- **Hiện là bản minh họa frontend, chưa xác thực tài khoản.** Trang hiển thị thông báo rõ ràng; chỉ dùng dữ liệu thử. Đăng ký hợp lệ chuyển đến đăng nhập kèm thông báo chưa tạo tài khoản thực tế. Đăng nhập hợp lệ mở hồ sơ khách hàng minh họa, không xác minh mật khẩu và không cấp vai trò nhân viên/quản trị.
- Hồ sơ minh họa lưu tên/email/điện thoại trong `sessionStorage`, khóa `an-moc:demo-profile:v1`, cho tab hiện tại. Không lưu mật khẩu, token hoặc vai trò và không gửi request đăng nhập/đăng ký/cập nhật hồ sơ. Lưu hồ sơ và đăng xuất có xử lý lỗi khi trình duyệt chặn lưu trữ.
- Mở `/ho-so` khi chưa có phiên minh họa sẽ chuyển đến đăng nhập. Header chuyển từ Đăng nhập sang Tài khoản khi đã có phiên. Đây là điều hướng để xem thử giao diện; khi tích hợp thật, backend phải xác thực và kiểm tra quyền cho mọi API hồ sơ.
- Quên mật khẩu/Đổi mật khẩu hiện mở thông báo chờ triển khai; chưa gửi email hoặc thay đổi mật khẩu. Không sửa backend/database, không cài thêm thư viện.
- Trang tại `src/pages/`, bố cục tại `src/layouts/AccountLayout.tsx`, CSS tại `src/styles/account.css`; validation và định dạng lưu trữ tại `src/features/auth/`, trạng thái phiên minh họa tại `src/context/DemoSessionContext.tsx`.
- `npm test` kiểm tra thêm validation và giới hạn dữ liệu được lưu cho phiên minh họa.

## Quản trị tài khoản và phân quyền

- `/quan-tri/tai-khoan`: màn hình **A11 / QLDA-43** (WBS Excel 1.5.4.4, YC01), bố cục quản trị có thanh điều hướng trái. Chỉ mục Tài khoản có trang; các mục quản trị khác và Đăng xuất mở thông báo chờ triển khai.
- Tìm theo tên hoặc email, kết hợp lọc theo vai trò và trạng thái. Bảng có thao tác chỉnh sửa, khóa và mở khóa trên từng dòng. Trên mobile, các dòng chuyển thành thẻ.
- **Tạo tài khoản**: nhập họ tên, email, số điện thoại, mật khẩu tạm và vai trò. Mặc định chọn Nhân viên Spa. Validation dùng lại quy tắc hồ sơ ở `src/features/auth/validation.ts`. Mật khẩu được kiểm tra theo giới hạn 8 ký tự đến 72 byte UTF-8 và được bỏ khỏi dữ liệu tài khoản.
- **Chỉnh sửa tài khoản**: cập nhật họ tên, email hoặc vai trò. Email phải hợp lệ và duy nhất trong danh sách. Thay đổi vai trò vẫn áp dụng quy tắc bảo vệ tài khoản quản trị.
- **Khóa hoặc mở khóa**: kiểm tra mã, tên và email trong hộp thoại rồi xác nhận. Bản minh họa ngăn quản trị viên tự hạ quyền hoặc tự khóa và bảo vệ tài khoản quản trị hoạt động cuối cùng.
- Giá trị vai trò dùng đúng enum `user.role` của CSDL: `CUSTOMER`, `STAFF`, `ADMIN`.
- **Hiện là bản minh họa, chưa gọi API.** Dữ liệu mẫu tại `src/features/admin/data.ts`, thay đổi chỉ giữ trong trang và mất khi tải lại. Chưa có kiểm tra đăng nhập/vai trò ở route; khi tích hợp, backend phải xác thực JWT và chỉ cho `ADMIN` truy cập API quản trị tài khoản.
- Trang tại `src/pages/AdminAccountsPage.tsx`, bố cục tại `src/layouts/AdminLayout.tsx`, nghiệp vụ và form tại `src/features/admin/`, CSS tại `src/styles/admin.css`. `npm test` kiểm tra tìm kiếm, lọc trạng thái, validation tạo và chỉnh sửa, cùng quy tắc đổi quyền và khóa.

## Cấu trúc dự kiến

- src/features/: auth, catalog, time-slots, appointments, reminders, orders, payments, treatment-sessions, admin, reports, faq, ai-chat.
- components/, layouts/, assets/: thành phần chung và tài nguyên trong src/.
- pages/, routes/: trang, định tuyến theo khách hàng / nhân viên spa / quản trị.
- services/: API client; context/, hooks/, types/, utils/: phần dùng chung.

| Sprint | Màn hình | WBS Excel |
|---|---|---|
| S3 | Tài khoản/hồ sơ, trang chủ, danh mục/chi tiết/bộ lọc, quản trị tài khoản | 1.5.4.1–1.5.4.4 |
| S4 | Chọn dịch vụ/ngày/giờ, đặt/hủy, lịch sử lịch hẹn | 1.7.4.1, 1.7.4.2 |
| S5 | Mua gói, thanh toán mô phỏng, đơn/số buổi, quản trị dịch vụ/gói | 1.10.4.1–1.10.4.3 |
| S6 | Chatbot FAQ/RAG, hướng dẫn sang luồng đặt lịch | 1.12.2.3.1, 1.12.2.3.2 |
| S7 | Quản lý lịch/đơn cho nhân viên, báo cáo theo thời gian | 1.14.2.3, 1.14.2.4, 1.14.3.2 |

Giao diện tiếng Việt, responsive (PF03), theo [thiết kế UI/UX](../docs/03-design/ui-ux/README.md). Hiển thị loading/lỗi rõ ràng; backend vẫn kiểm tra quyền. Không đặt khóa LLM/Email/SMS ở frontend. Copy .env.example khi triển khai.
