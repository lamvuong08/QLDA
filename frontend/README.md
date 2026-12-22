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

## Trợ lý An Mộc (QLDA-37)

- Widget xuất hiện trên các trang khách hàng cho Guest và Customer sau khi xác định trạng thái đăng nhập. Hội thoại giữ trong bộ nhớ của tab khi điều hướng giữa các trang này và được xóa khi đổi phiên đăng nhập hoặc rời tài liệu.
- Chế độ phát triển bật câu trả lời mô phỏng mặc định. Đặt `VITE_CHATBOT_MOCK_ENABLED=false` để kiểm tra trạng thái tạm thời không khả dụng. Bản build production chỉ cho phép mô phỏng khi có cấu hình rõ ràng `VITE_CHATBOT_MOCK_ENABLED=true` tại thời điểm build.
- Khi cần giá và thời lượng, trợ lý đọc danh mục công khai từ `GET /api/services`. Gói liệu trình dùng dữ liệu hiện có của trang gói. Trợ lý mở trang đặt lịch với `/dat-lich?service=<id>`; trang xác nhận tiếp tục dùng đăng nhập và tham số `next` hiện có.
- Chạy `node --experimental-strip-types --test tests/chatbot.test.mjs` để kiểm tra quy tắc phản hồi, phân quyền hiển thị, đường dẫn và cách hủy truy vấn danh mục.

Quản trị viên mở `/quan-tri/tro-ly` để quản lý FAQ, xem nhật ký mẫu và thử bật hoặc tắt trợ lý. Backend chưa có API quản trị trợ lý. Dữ liệu mẫu và thay đổi chỉ tồn tại trong bộ nhớ của trang demo, được đặt lại khi rời trang hoặc tải lại. Công tắc trên trang này dùng cho demo quản trị. Bản production chỉ bật demo khi đặt `VITE_ADMIN_CHATBOT_MOCK_ENABLED=true` tại thời điểm build.

## Trang chủ đã triển khai

- Màn hình **C01 / QLDA-10**, node `1:21` trong [Figma An Mộc Spa](https://www.figma.com/design/8zkVASSL8xCBxfik33sgG0/?node-id=1-21).
- Gồm header, hero, điểm nhấn, giới thiệu, dịch vụ, gói liệu trình, trải nghiệm, quy trình đặt lịch, FAQ và footer.
- Bản desktop ban đầu đối chiếu frame 1440 × 3767. Footer, phần trải nghiệm và quy trình đặt lịch đã được cải thiện theo yêu cầu riêng; bố cục tự điều chỉnh trên tablet/mobile và có menu thu gọn.
- Ảnh gốc Figma tại `src/assets/home/`; nội dung hiển thị tại `src/features/home/content.ts`; trang tại `src/pages/HomePage.tsx`; màu sắc/khoảng cách tại `src/styles/home.css`.
- Khu vực dịch vụ nổi bật lấy dữ liệu từ backend và dẫn đến chi tiết theo ID dịch vụ. Đặt lịch dẫn đến `/dat-lich`.

## Danh mục và chi tiết dịch vụ

- `/dich-vu`: danh mục dịch vụ QLDA-14, tham chiếu C02 / M02 và cải thiện UI/UX theo yêu cầu. Ô tìm kiếm có placeholder “Tìm kiếm dịch vụ...”, hỗ trợ tên có/không dấu, không phân biệt hoa/thường và có nút xóa riêng.
- `/dich-vu/:id`: chi tiết dùng bố cục C03 / M03 và lấy dữ liệu từ `GET /api/services/:id`. Nút đặt lịch chuyển đến `/dat-lich?service=:id` với cùng ID số.
- Các nhóm lọc được lấy từ danh mục backend. Bộ lọc nâng cao giữ điều kiện đã áp dụng khi thu gọn. Giá và thời lượng phải là số nguyên không âm và khoảng từ/đến hợp lệ.
- Card hiển thị danh mục, thời lượng có icon đồng hồ, giá và CTA thẳng hàng; bố cục 3/2/1 cột theo desktop/tablet/mobile. Mục Dịch vụ active trên danh sách và chi tiết. Footer dùng chung với trang chủ.
- Trang chủ, danh mục và trang đặt lịch dùng chung `GET /api/services`. Chạy backend với danh mục dịch vụ và ca làm việc có dữ liệu để thử trọn luồng đặt và hủy lịch.
- Khi deploy, cấu hình static host trả về `index.html` cho đường dẫn frontend chưa trùng file tĩnh để mở trực tiếp và tải lại trang chi tiết. Không cần thay đổi backend API.
- Chạy `npm test` để kiểm tra tìm kiếm/lọc/validation/định dạng tiền bằng Node.js tích hợp sẵn; `npx tsc --noEmit` để kiểm tra kiểu; `npm run build` để kiểm tra TypeScript cùng bản production. Dự án hiện chưa cấu hình lint.

## Danh sách và chi tiết gói liệu trình

- `/goi-lieu-trinh`: 3 gói An nhiên, Rạng rỡ, Thư thái theo thiết kế C04 / M04, kèm footer dùng chung. Desktop 3 cột, tablet 2 cột, mobile 1 cột.
- `/goi-lieu-trinh/an-nhien`, `/goi-lieu-trinh/rang-ro`, `/goi-lieu-trinh/thu-thai`: chi tiết theo bố cục C05 / M20. Figma có mẫu chi tiết riêng cho An nhiên; hai gói còn lại dùng cùng bố cục và thông tin đã được cung cấp.
- Chỉ An nhiên có thời hạn **minh họa 90 ngày**. Thời hạn của Rạng rỡ và Thư thái chưa được xác định, hiển thị thông báo chờ cập nhật; không suy ra thời hạn từ gói khác.
- Dữ liệu tại `src/features/packages/data.ts`, dùng chung cho trang chủ và trang gói. Ảnh tái sử dụng tại `src/assets/home/` đã đối chiếu trùng với tài nguyên Figma.
- Trang chi tiết gói có nút **Đặt lịch** mở luồng đặt lịch hiện tại. Gói liệu trình được tư vấn và bán tại quầy.
- Trang gói có trường hợp không tìm thấy mã gói và liên kết quay lại danh sách. Menu giữ kiểu chữ thông thường, không thêm nền active như yêu cầu giao diện hiện tại.

## Đăng nhập, đăng ký, hồ sơ và phân quyền

- QLDA-12 đăng ký vẫn dùng API thật. QLDA-13 đã nối login với API QLDA-28, khôi phục tài khoản qua GET /api/users/me và logout qua POST /api/auth/logout. Không còn phiên xác thực demo hoặc tài khoản hardcode để cấp quyền.
- JWT chỉ nằm trong cookie HttpOnly; frontend không lưu JWT vào localStorage/sessionStorage và không nhận access_token trong JSON cookie login. API client dùng credentials include, X-Auth-Mode cookie và lấy signed CSRF trước mỗi write.
- AuthProvider chờ kiểm tra phiên trước khi mở trang bảo vệ và phân biệt 401 với lỗi mạng. Header dùng tài khoản thật. Đích mặc định sau đăng nhập là `/ho-so` cho CUSTOMER, `/nhan-vien` cho STAFF và `/quan-tri/tai-khoan` cho ADMIN. Tham số `next` hợp lệ được ưu tiên. ADMIN không kế thừa quyền STAFF.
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

Phạm vi tích hợp này là tài khoản và phân quyền. Dữ liệu minh họa của danh mục và gói liệu trình nằm ngoài luồng xác thực; luồng đặt lịch đã tích hợp API ở mục Đặt lịch hẹn bên dưới.

## Lịch hẹn của tôi — xem và hủy lịch thật

- Mở `/lich-hen` bằng tài khoản CUSTOMER để xem các lịch của chính mình. Trang danh sách và chi tiết lấy từ `GET /api/appointments` và `GET /api/appointments/:id`. URL chi tiết dùng ID số. Giao diện hiển thị mã lịch do API trả về.
- Tab Sắp tới gồm lịch đã đặt, đã tiếp nhận và đang thực hiện. Tab Đã kết thúc gồm lịch hoàn thành và không đến. Tab Đã hủy hiển thị lịch đã hủy.
- Nút **Hủy lịch hẹn** chỉ hiện cho lịch `BOOKED` có `cancellationAllowed=true`. Hộp thoại gửi `POST /api/appointments/:id/cancel` qua API client sử dụng cookie và CSRF. Chỉ cập nhật giao diện khi Backend trả lịch `CANCELLED`. Lỗi mạng hoặc từ chối hủy hiển thị ngay trong hộp thoại.
- Nghiệm thu QLDA-18 trên [schema test riêng](../docs/03-design/api/appointments-api.md#nghiệm-thu-trên-windows). Nối Frontend với Backend test qua `VITE_API_BASE_URL=http://localhost:5001/api`, đăng nhập CUSTOMER test, tạo lịch chưa thanh toán còn ít nhất 2 giờ và hủy tại danh sách hoặc chi tiết. Kiểm tra Network trả `200`, lịch xuất hiện ở tab Đã hủy, đơn và nhắc lịch chờ chuyển `CANCELLED`, và giờ khả dụng trở lại nếu ca còn trống. Kiểm tra đường dẫn lịch của khách khác với tài khoản test thứ hai.
- Hồi quy Frontend chạy `npm.cmd test` và `npm.cmd run build`. Kiểm thử MySQL chạy từ Backend bằng `node --test tests/integration/appointments.test.js`.

## Đặt lịch hẹn — tích hợp API (QLDA-36 + QLDA-95)

Luồng đặt lịch dịch vụ lẻ gọi API thật của QLDA-30 theo [contract](../docs/03-design/api/appointments-api.md). Adapter tại `src/features/booking/booking.api.ts`; cookie và CSRF do `apiClient` xử lý.

- `/dat-lich` (C10/M07): danh sách dịch vụ lấy từ `GET /api/services` (QLDA-29) với ID số thật `dichvu_id`; giờ trống lấy từ `GET /api/services/:id/available-slots?date=`. Chỉ hiển thị giờ còn trống (bước 30 phút, nằm trọn trong ca làm), nhóm sáng/chiều/tối; giờ đã qua bị loại theo `Asia/Ho_Chi_Minh` và danh sách được tải lại khi quay lại tab. Ngày không còn giờ trống hiện hướng dẫn chọn ngày khác. URL `?service=<id>&date=&time=` giữ lựa chọn; ID không có trong danh mục thì chọn dịch vụ đầu tiên.
- `/dat-lich/xac-nhan`: cần đăng nhập tài khoản **CUSTOMER** (API chỉ cho CUSTOMER đặt lịch). Chưa đăng nhập → nút "Đăng nhập để đặt lịch" với `next` giữ nguyên lựa chọn; tài khoản STAFF/ADMIN được báo không đặt được. Thông tin liên hệ hiển thị từ tài khoản (API dùng email tài khoản để gửi xác nhận/nhắc lịch), sửa tại `/ho-so`.
- Xác nhận gửi `POST /api/appointments` kèm `Idempotency-Key`. Cùng một lựa chọn dùng lại cùng key (lưu trong `sessionStorage`, khóa `an-moc:booking-idempotency:v1`, chỉ gồm lựa chọn và key) nên bấm lại sau lỗi mạng/timeout không tạo hai lịch; lựa chọn mới dùng key mới.
- Lỗi: `409 SLOT_UNAVAILABLE` → `/dat-lich/khung-gio-da-kin` (C25/M22) gợi ý tối đa 3 giờ trống thật cùng ngày; `CUSTOMER_SCHEDULE_CONFLICT`, `BOOKING_BUSY`, `IDEMPOTENCY_KEY_CONFLICT`, lỗi mạng… hiển thị thông báo tiếng Việt ngay dưới nút; 401 chuyển sang đăng nhập.
- `/dat-lich/thanh-cong?id=<id>` (C12/M21): đọc lại lịch bằng `GET /api/appointments/:id` (chỉ chủ lịch xem được) và hiện mã lịch, dịch vụ, ngày giờ, kỹ thuật viên, chi phí. Nút "Xem lịch của tôi" dẫn tới `/lich-hen` (danh sách lịch thật của tài khoản).
- `BookingDetailCard` và `BookingSummary` hiển thị dịch vụ từ API. Danh mục chưa có ảnh (`hinh_anh` NULL) dùng ảnh minh họa theo danh mục (`serviceImage.ts`).
- Thanh toán 100% tại spa; trang không thu tiền. Không còn chế độ minh họa (`LH-DEMO-`, `demoControls`, bản nháp liên hệ đã bỏ).
- `npm test` (`tests/booking.test.mjs`) kiểm tra múi giờ, URL, nhóm giờ, map dữ liệu dịch vụ/giờ trống/lịch hẹn qua allowlist, CSRF + `Idempotency-Key` khi đặt, tái sử dụng key và thông báo lỗi.
- Chạy thật: backend `develop` (có QLDA-30) + MySQL có ca làm (`lichlamviec`) cho ngày cần đặt; xem [setup local](../database/README.md).

## Cải thiện giao diện đặt lịch

- Stepper ba bước dùng chung ở trang chọn lịch và xác nhận; bước dịch vụ cập nhật khi dropdown được focus. Card dịch vụ hiển thị ảnh, tên, thời lượng, giá và lựa chọn thay đổi.
- Calendar tháng giữ component Astryx, mũi tên trái/phải, viền ngày hôm nay và giới hạn ngày đã qua. Khung giờ được nhóm sáng/chiều/tối; legend có biểu tượng và chữ.
- Booking Summary hiển thị trên mọi kích thước, cập nhật giá/thời lượng/ngày/giờ kết thúc. Đổi ngày giữ giờ còn hợp lệ hoặc xóa giờ không hợp lệ để người dùng chọn lại; nút tiếp tục bị khóa khi thiếu giờ khả dụng. Giờ hiện tại được kiểm tra lại định kỳ và khi quay lại tab.
- Thành phần riêng tại `src/features/booking/BookingStepper.tsx`, `TimeSlotPicker.tsx`, `BookingSummary.tsx`. Không thêm dependency, không thay đổi Header/Footer dùng chung.
- Kiểm tra logic bằng `npm test`; kiểm tra TypeScript và bundle bằng `npm run build`. Dự án chưa cấu hình ESLint.

## Quản trị tài khoản và phân quyền

- `/quan-tri/tai-khoan`: màn hình **A11 / QLDA-43** (WBS Excel 1.5.4.4, YC01) cho vai trò `ADMIN`. Mục Tài khoản mở trang quản trị và nút Đăng xuất ở cuối sidebar kết thúc phiên. Các mục quản trị khác hiển thị thông báo chờ triển khai.
- Tìm theo tên hoặc email, kết hợp lọc theo vai trò và trạng thái. Bảng có thao tác chỉnh sửa, khóa và mở khóa trên từng dòng. Trên mobile, các dòng chuyển thành thẻ.
- **Tạo tài khoản**: nhập họ tên, email, số điện thoại, mật khẩu tạm và vai trò. Mặc định chọn Nhân viên Spa. Validation dùng lại quy tắc hồ sơ ở `src/features/auth/validation.ts`. Mật khẩu được kiểm tra theo giới hạn 8 ký tự đến 72 byte UTF-8 và được bỏ khỏi dữ liệu tài khoản.
- **Chỉnh sửa tài khoản**: cập nhật họ tên, email hoặc vai trò. Email phải hợp lệ và duy nhất trong danh sách. Thay đổi vai trò vẫn áp dụng quy tắc bảo vệ tài khoản quản trị.
- **Khóa hoặc mở khóa**: kiểm tra mã, tên và email trong hộp thoại rồi xác nhận. Bản minh họa ngăn quản trị viên tự hạ quyền hoặc tự khóa và bảo vệ tài khoản quản trị hoạt động cuối cùng.
- Giá trị vai trò dùng đúng enum `user.role` của CSDL: `CUSTOMER`, `STAFF`, `ADMIN`.
- Route dùng phiên xác thực và kiểm tra quyền `ADMIN`. Các thao tác quản trị vẫn dùng dữ liệu mẫu tại `src/features/admin/data.ts`; thay đổi chỉ giữ trong trang và mất khi tải lại.
- Trang tại `src/pages/AdminAccountsPage.tsx`, bố cục tại `src/layouts/AdminLayout.tsx`, nghiệp vụ và form tại `src/features/admin/`, CSS tại `src/styles/admin.css`. `npm test` kiểm tra tìm kiếm, lọc trạng thái, validation tạo và chỉnh sửa, cùng quy tắc đổi quyền và khóa.

## Staff bán gói và ghi nhận thanh toán tại quầy (QLDA-44)

- Nhân viên đăng nhập vào `/nhan-vien` rồi chọn **Đơn hàng**. Các route bán gói thuộc `/nhan-vien/don-hang` và dùng `ProtectedRoute` với vai trò `STAFF`. Xác thực và đăng xuất dùng luồng hiện có.
- **QLDA-52** dùng API client chung `src/features/orders/orders.api.ts`. Xem [OpenAPI đơn hàng](../docs/03-design/api/orders.openapi.yaml).
  - Danh sách dùng `GET /api/orders` để tìm theo mã đơn, tên, email hoặc số điện thoại, kết hợp bộ lọc trạng thái và ngày cùng phân trang trên máy chủ.
  - Lập đơn: tìm khách qua `GET /api/orders/customers`, gói đang bán qua `GET /api/packages`, lập đơn `POST /api/orders/packages` (giá lấy lại ở server).
  - Thu tiền qua `POST /api/orders/:id/confirm-payment`. Màn hình kết quả hiển thị tình trạng email xác nhận do API trả về.
  - Trạng thái `CONFIRMED` hiển thị là “Đã thanh toán”. URL dùng `donhang_id` và màn hình hiển thị mã đơn.

## Khách xem đơn và theo dõi số buổi (QLDA-45 + QLDA-52)

- `/don-hang` dùng `GET /api/orders/my` để lọc và phân trang đơn của khách đang đăng nhập. `/don-hang/:id` dùng `GET /api/orders/:id`. API trả 404 với đơn của khách khác.
- Lịch sử hiển thị cả đơn gói và đơn dịch vụ lẻ. Thẻ liệu trình của gói đã thanh toán lấy tên dịch vụ, tổng số buổi, số đã sử dụng, số đã đặt, số còn có thể đặt và hạn sử dụng từ API.
- API đặt lịch QLDA-30 hiện tạo đơn dịch vụ lẻ. Việc đặt buổi từ một gói đã mua chưa được tích hợp.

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
