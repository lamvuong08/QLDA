# Frontend – Mộc An Spa Web

**Phụ trách:** TV3 Đỗ Đặng Lâm Vương – **Tech Lead kiêm Frontend + UI/UX**; điều phối kỹ thuật, review, quy ước code và tích hợp FE/BE cùng TV2/TV4. TV4 hỗ trợ quản trị tài khoản, tích hợp API.

Frontend sử dụng React + TypeScript và Vite. Trang chủ dùng các thành phần Astryx, CSS tùy chỉnh theo thông số Figma và font Inter được lưu cùng ứng dụng. TV4 phụ trách khung/chốt công nghệ theo WBS Excel 1.3.3.5, phối hợp TV3 (Tech Lead) và TV2.

## Chạy giao diện

Sử dụng Node.js 22.20 trở lên:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Mở địa chỉ local mà Vite in ra (mặc định http://localhost:5173, cố định port 5173 để khớp CORS). Chạy `npm run build` để kiểm tra TypeScript và tạo bản production trong `dist/`; `npm run preview` để xem bản build.

## Trang chủ đã triển khai

- Màn hình **C01 / QLDA-10**, node `1:21` trong [Figma An Mộc Spa](https://www.figma.com/design/8zkVASSL8xCBxfik33sgG0/?node-id=1-21).
- Gồm header, hero, điểm nhấn, giới thiệu, dịch vụ, gói liệu trình, trải nghiệm, quy trình đặt lịch, FAQ và footer.
- Bản desktop ban đầu đối chiếu frame 1440 × 3767. Footer, phần trải nghiệm và quy trình đặt lịch đã được cải thiện theo yêu cầu riêng; bố cục tự điều chỉnh trên tablet/mobile và có menu thu gọn.
- Ảnh gốc Figma tại `src/assets/home/`; nội dung hiển thị tại `src/features/home/content.ts`; trang tại `src/pages/HomePage.tsx`; màu sắc/khoảng cách tại `src/styles/home.css`.
- Liên kết dịch vụ dẫn đến danh mục riêng; nút xem chi tiết dẫn đến dịch vụ tương ứng. Menu và nút xem gói liệu trình dẫn đến trang gói riêng. Đăng nhập dẫn đến giao diện tài khoản; đặt lịch dẫn đến `/dat-lich`. Dữ liệu đang là dữ liệu minh họa theo thiết kế; chưa gọi API và không cần chạy backend.

## Danh mục và chi tiết dịch vụ

- `/dich-vu`: danh mục dịch vụ QLDA-14, tham chiếu C02 / M02 và cải thiện UI/UX theo yêu cầu. Ô tìm kiếm có placeholder “Tìm kiếm dịch vụ...”, hỗ trợ tên có/không dấu, không phân biệt hoa/thường và có nút xóa riêng.
- `/dich-vu/massage`, `/dich-vu/cham-soc-da`, `/dich-vu/goi-duong-sinh`: chi tiết dùng bố cục C03 / M03. Figma cung cấp nội dung chi tiết massage; hai dịch vụ còn lại chỉ dùng tên, nhóm, giá và thời lượng đã có, không tự thêm cam kết liệu trình.
- Header, footer và thông báo chức năng dùng chung. Các nút khám phá và chi tiết trên trang chủ đã dẫn đến trang tương ứng. Đăng nhập dẫn đến giao diện tài khoản; đặt lịch dẫn đến `/dat-lich`, không gọi API. Nút đặt lịch ở chi tiết dịch vụ giữ dịch vụ đang xem.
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

## Đăng nhập, đăng ký, hồ sơ và phân quyền

- QLDA-12 đăng ký vẫn dùng API thật. QLDA-13 đã nối login với API QLDA-28, khôi phục tài khoản qua GET /api/users/me và logout qua POST /api/auth/logout. Không còn phiên xác thực demo hoặc tài khoản hardcode để cấp quyền.
- JWT chỉ nằm trong cookie HttpOnly; frontend không lưu JWT vào localStorage/sessionStorage và không nhận access_token trong JSON cookie login. API client dùng credentials include, X-Auth-Mode cookie và lấy signed CSRF trước mỗi write.
- AuthProvider chờ kiểm tra phiên trước khi mở trang bảo vệ, phân biệt 401 với lỗi mạng; không fallback demo. Header dùng tài khoản thật. CUSTOMER về /ho-so, STAFF về /nhan-vien, ADMIN về /quan-tri; ADMIN không kế thừa STAFF. Tham số next có allowlist nội bộ.
- /ho-so hiển thị dữ liệu thật, tạm thời chỉ đọc; không lưu thay đổi giả. Hai trang vai trò chỉ hiển thị danh tính, vai trò, logout và liên kết có thật, không có dashboard/thống kê giả. Backend workspace endpoints cũng áp dụng authorize.
- Giao diện login/register giữ layout, màu, font, CSS và breakpoint cũ. Bỏ ghi chú demo tài khoản, thêm trạng thái loading/error và trang từ chối quyền cùng phong cách. Quên mật khẩu/đổi mật khẩu trên UI chưa được tích hợp trong task này.
- Đăng ký không tự đăng nhập. Form login giữ nguyên password bytes, không áp minimum của đăng ký để tránh chặn credential cũ hợp lệ. Logout xóa cookie nhưng chưa thu hồi JWT đã bị sao chép trước đó.
- Khi quay lại tab, FE kiểm tra lại tài khoản với BE. Nếu API khu vực làm việc trả 403, FE đọc lại `/users/me` để cập nhật vai trò và liên kết điều hướng; tài khoản bị khóa hoặc phiên hết hạn được đưa về trạng thái chưa đăng nhập. Phản hồi kiểm tra phiên cũ không được ghi đè hoặc cản phiên đăng nhập mới.
- Test: npm.cmd test, npm.cmd run test:auth, npm.cmd run test:register. Không thêm frontend test framework/router mới. Hướng dẫn DB thật, DB test riêng, ba vai trò, Postman và Git: [QLDA-13](../docs/04-testing/QLDA-13-huong-dan-setup-va-kiem-thu.md).

### Chạy và kiểm tra luồng tài khoản với BE

1. Bật BE tại `http://localhost:5000` theo hướng dẫn backend hiện có. FE dùng `VITE_API_BASE_URL=http://localhost:5000/api` trong `.env` hoặc `.env.local`; nếu cùng tồn tại, kiểm tra giá trị trong `.env.local` trước. Khởi động lại Vite sau khi đổi biến môi trường.
2. Chạy `npm.cmd run dev` trong `frontend`, mở đúng `http://localhost:5173` để khớp Origin/CORS và cookie. Không đổi sang `127.0.0.1` khi API vẫn dùng `localhost`.
3. Mở `/dang-ky`, tạo tài khoản bằng email chưa sử dụng, sau đó đăng nhập ở `/dang-nhap`. Tài khoản mới có quyền CUSTOMER và được đưa về `/ho-so`; tải lại trang vẫn lấy thông tin từ `/users/me`.
4. Dùng tài khoản STAFF hoặc ADMIN đã được cấp quyền trong DB để kiểm tra `/nhan-vien` hoặc `/quan-tri`. FE không cung cấp tài khoản mẫu, chọn vai trò khi đăng ký, hoặc tự nâng quyền. CUSTOMER truy cập hai đường dẫn này phải thấy thông báo không có quyền; STAFF và ADMIN cũng không truy cập chéo khu vực.
5. Đăng xuất rồi mở lại `/ho-so`: FE phải chuyển về đăng nhập. Sai mật khẩu, email trùng, mất kết nối và yêu cầu bị giới hạn phải báo lỗi, không tạo phiên hoặc thông báo thành công giả.

Kiểm thử tự động hợp đồng FE–BE: chạy `npm.cmd run test:auth:contract` trong `frontend`. Lệnh cần dependency của cả hai thư mục đã được cài bằng `npm.cmd ci`; chỉ đọc và sử dụng app/handler BE hiện có, chạy HTTP trên cổng ngẫu nhiên với repository kiểm thử trong bộ nhớ. Các ca kiểm tra bao gồm đăng ký, email trùng, sai mật khẩu, cookie/CSRF, khôi phục phiên, đăng xuất, ba vai trò, thay đổi quyền và khóa tài khoản. Không kết nối MySQL, không đọc `.env`, không tạo tài khoản trong DB thật. Đây là kiểm thử hợp đồng qua HTTP, chưa thay thế kiểm thử giao diện trên trình duyệt với MySQL thật.

Phạm vi tích hợp này là tài khoản và phân quyền. Dữ liệu minh họa của danh mục, gói liệu trình và luồng đặt lịch nằm ngoài luồng xác thực; API đặt lịch chưa có trong BE hiện tại.

## Lịch hẹn của tôi — giao diện QLDA-18

- Thiết kế nguồn: [C13 desktop](https://www.figma.com/design/OPpLak7caLuzGUMG80PGvG/AnMocSpa_v1?node-id=1-469), [M09 mobile](https://www.figma.com/design/OPpLak7caLuzGUMG80PGvG/AnMocSpa_v1?node-id=3-1255). Trang danh sách tại `/lich-hen`; header và nút “Xem lịch của tôi” sau đặt lịch đã dẫn đến trang này.
- Trang đã được cải thiện UI/UX: tiêu đề và mô tả mới, nút Đặt lịch mới, header active, ba tab lớn có số lượng, thẻ gồm khối ngày / thông tin dịch vụ / trạng thái và thao tác. Nút Xem chi tiết và Hủy lịch nằm trong từng thẻ. Mobile xếp thẻ dọc, giữ nguyên tên và ngày giờ, có bộ lọc đầy đủ.
- Tab Sắp tới dùng `BOOKED` (Đã đặt lịch), tab hoàn thành dùng `COMPLETED`, tab đã hủy dùng `CANCELLED`, đúng các giá trị hiện có trong schema lịch hẹn. Không dùng `CONFIRMED` của đơn hàng làm trạng thái lịch. Sắp tới sắp tăng dần ngày/giờ; hai tab lịch sử sắp giảm dần; bộ lọc không đổi thứ tự dữ liệu gốc.
- `/lich-hen/LH-001` mở trang chi tiết hiện có. Hộp thoại hủy dùng chung, mặc định focus vào Giữ lịch hẹn, hỗ trợ Escape và trả focus về nút mở. Chỉ lịch `BOOKED` có cờ `cancellationAllowed=true` từ nguồn dữ liệu mới hiển thị thao tác hủy. Không tự đặt thời hạn hủy theo giờ; lịch hoàn thành/đã hủy không được hủy, kể cả khi cờ nguồn bị sai.
- Nguồn mock tách tại `src/features/appointments/data.ts`, giữ ba ví dụ Figma và chỉ hiển thị các trường đã có; ngày mẫu được tính tương đối theo ngày Việt Nam để lịch Sắp tới không nằm trong quá khứ. Không hiển thị ghi chú kỹ thuật/mock trên UI khách hàng. Dữ liệu vẫn là mẫu, không phải lịch cá nhân hoặc lịch vừa đặt trong DB.
- BE chưa có API danh sách, chi tiết hoặc hủy lịch hẹn cho khách hàng. Sau xác nhận hủy, FE thông báo chưa thể hủy trực tuyến và giữ nguyên dữ liệu, không giả lập thành công hoặc gọi endpoint tự đặt. Cần hợp đồng API và điều kiện hủy từ BE trước khi vận hành thực tế.
- `useAppointments` có trạng thái loading/error/ready, hỗ trợ hủy yêu cầu khi unmount và thử lại. Có skeleton, empty state riêng từng tab và error state an toàn. Mock không tạo độ trễ hoặc lỗi ngẫu nhiên; các trạng thái này được kiểm tra với nguồn dữ liệu tiêm vào khi kiểm thử.
- Footer giữ nội dung và kiểu hiển thị cũ, hiện cả trên mobile; layout flex đẩy footer xuống đáy viewport mà không fixed hoặc đặt chiều cao trang cố định. CSS chỉ tác động phạm vi lịch hẹn.
- Không thêm dependency hoặc sửa BE. Kiểm tra: `npm.cmd test`, `npm.cmd run build`; riêng logic lịch hẹn: `node --experimental-strip-types --test tests/appointments.test.mjs`. Dự án chưa cấu hình lint. [Báo cáo thay đổi và phối hợp BE](docs/appointments-ui-review.md).

## Đặt lịch hẹn — giao diện minh họa

- `/dat-lich`: chọn dịch vụ, ngày và giờ theo C10/M07. Calendar dùng Astryx, bắt đầu tuần từ thứ Hai, hỗ trợ chuyển tháng và bàn phím. Desktop có lịch và giờ cạnh nhau, thanh tóm tắt bên dưới; mobile xếp một cột. Tái sử dụng `CustomerHeader`, `CustomerFooter` và ảnh dịch vụ hiện có.
- `/dat-lich/xac-nhan`: form liên hệ bên trái và chi tiết lịch hẹn bên phải theo tỷ lệ 60:40; dưới 896px xếp form trước, chi tiết sau. Prefill từ bản nháp của tab hoặc thông tin tài khoản CUSTOMER thật nếu có; không ghi đè dữ liệu khách đang sửa. Giữ họ tên/email/điện thoại trên cả mobile để kiểm tra và sửa đủ thông tin.
- `/dat-lich/thanh-cong`: kết quả theo C12/M21, chỉ hiện khi tab có kết quả minh họa đã xác nhận. Mã có tiền tố `LH-DEMO-`; tải lại trang không tạo thêm kết quả. Nút Xem lịch của tôi dẫn tới `/lich-hen`; danh sách mẫu hiện chưa đồng bộ biên nhận đặt lịch của tab hoặc DB.
- `/dat-lich/khung-gio-da-kin`: nhánh C25/M22, cho chọn giờ thay thế và giữ dịch vụ/ngày. Công cụ mô phỏng chỉ có trong development khi thêm `&demoControls=1` vào URL xác nhận hợp lệ, sau đó mở “Công cụ kiểm thử giao diện”. Mặc định và bản production không hiển thị checkbox. Không giả lập lỗi ngẫu nhiên hoặc khẳng định tồn kho giờ thực tế.
- Ngày/giờ hiện tại lấy theo `Asia/Ho_Chi_Minh`. Ngày đã qua, giờ đã qua và giờ kín bị chặn; truy cập trực tiếp bước xác nhận với tham số thiếu/sai hiển thị hướng dẫn chọn lại. Ngày trong Figma là dữ liệu mẫu, không hardcode làm ngày đặt mặc định.
- Lưới giờ mẫu 09:00–22:30, cách 30 phút; giờ kín mẫu từ Figma. Chưa xác định chính sách giờ hoạt động thật. Thời lượng/giá lấy từ danh mục hiện có, giờ kết thúc tính theo dịch vụ.
- **Chỉ frontend demo:** chưa tạo lịch thật, chưa gửi email, chưa tích hợp API đặt lịch hay thanh toán; QLDA-13 chỉ bổ sung nguồn liên hệ từ tài khoản thật. Kết quả gần nhất của tab lưu ở `sessionStorage`, khóa `an-moc:demo-booking:v1`, chỉ gồm chế độ demo/mã/dịch vụ/ngày/giờ; kết quả không chứa thông tin liên hệ. Nếu trình duyệt chặn lưu trữ, hiển thị lỗi thay vì báo thành công.
- Bản nháp liên hệ riêng tại `an-moc:booking-contact-draft:v1` trong `sessionStorage` của tab, chỉ giữ họ tên/email/điện thoại khi chỉnh form để quay lại bước trước không mất dữ liệu (kể cả nhập chưa xong). Bản nháp được xóa khi xác nhận mô phỏng thành công; không thay đổi hồ sơ, không đưa liên hệ vào URL, không dùng LocalStorage. Nếu lưu trữ bị chặn, nút quay lại hiển thị lỗi và giữ nguyên form.
- `BookingDetailCard` gom ảnh dịch vụ, thời lượng, ngày/giờ, thanh toán tại spa và tổng chi phí. Nút xác nhận ở cuối card liên kết với form bằng thuộc tính `form`, khóa khi dữ liệu không hợp lệ hoặc giờ đã qua; lỗi từng trường xuất hiện khi rời ô nhập. Tái sử dụng `AccountField`, `validateProfile`, `BookingStepper`, dữ liệu và cách định dạng giá hiện có.
- Logic tại `src/features/booking/model.ts`, bố cục tại `src/layouts/BookingLayout.tsx`, các trang `Booking*.tsx`, CSS riêng `src/styles/booking.css`. `npm test` kiểm tra múi giờ, ngày hợp lệ, khung giờ, điều kiện chuyển bước, thời lượng và giới hạn dữ liệu lưu.

## Cải thiện giao diện đặt lịch

- Stepper ba bước dùng chung ở trang chọn lịch và xác nhận; bước dịch vụ cập nhật khi dropdown được focus. Card dịch vụ hiển thị ảnh, tên, thời lượng, giá và lựa chọn thay đổi.
- Calendar tháng giữ component Astryx, mũi tên trái/phải, viền ngày hôm nay và giới hạn ngày đã qua. Khung giờ được nhóm sáng/chiều/tối, giữ nguyên 28 giờ mẫu; legend có biểu tượng và chữ.
- Booking Summary hiển thị trên mọi kích thước, cập nhật giá/thời lượng/ngày/giờ kết thúc. Đổi ngày giữ giờ còn hợp lệ hoặc xóa giờ không hợp lệ để người dùng chọn lại; nút tiếp tục bị khóa khi thiếu giờ khả dụng. Giờ hiện tại được kiểm tra lại mỗi giây và khi quay lại tab.
- Thành phần riêng tại `src/features/booking/BookingStepper.tsx`, `TimeSlotPicker.tsx`, `BookingSummary.tsx`. Không thêm dependency, không thay đổi Header/Footer dùng chung, không bổ sung API hoặc dữ liệu lịch thật.
- Kiểm tra logic bằng `npm test`; kiểm tra TypeScript và bundle bằng `npm run build`. Dự án chưa cấu hình ESLint.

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

## QLDA-12 — chạy đăng ký thật

- Backend local: `http://localhost:5000`; frontend: `http://localhost:5173/dang-ky`. CORS backend phải là `http://localhost:5173`. Script dev dùng `--strictPort`, không tự chuyển sang port khác.
- `VITE_API_BASE_URL` lấy từ `.env.local`/`.env`; mặc định ở API client là `http://localhost:5000/api`. Có thể copy `.env.example` thành `.env.local` nếu chưa có. Không đưa secret backend vào frontend.
- Điện thoại bắt buộc: nhận 10 chữ số đầu 03/05/07/08/09, hoặc +84 tương ứng; bỏ khoảng trắng, ngoặc, dấu chấm/gạch nối, lưu đầu 0. Đây là kiểm tra cú pháp, không xác minh số đang được cấp hay sở hữu.
- Mật khẩu đăng ký ít nhất 8 ký tự Unicode, tối đa 72 byte UTF-8, không toàn khoảng trắng; giữ nguyên khoảng trắng hợp lệ và Unicode.
- `npm.cmd test`: toàn bộ test; `npm.cmd run test:register`: validation, service, API client và submit guard. Các test này dùng Node test runner, không phải React DOM component test.
- Hướng dẫn website, MySQL, Postman, integration test và Git: [QLDA-12](../docs/04-testing/QLDA-12-huong-dan-setup-va-kiem-thu.md).
