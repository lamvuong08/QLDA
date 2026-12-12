# 🌿 Website đặt lịch và bán gói liệu trình cho spa tích hợp chatbot AI

> **Cập nhật QLDA-28:** Backend tài khoản đã có mã nguồn, package.json, SQL V3 và test. Xem [backend/README.md](backend/README.md) và [hướng dẫn Windows/Postman](docs/04-testing/QLDA-28-practice-guide.md). Các đoạn bên dưới nói chưa có mã/package.json/SQL là trạng thái khởi tạo cũ; dùng hướng dẫn module mới để chạy thực tế.


> Đồ án môn Quản lý dự án CNTT – HUTECH
>
> Đơn vị nghiệp vụ: **Mộc An Spa**
>
> Thời gian kế hoạch: **16/11/2026–10/01/2027**, bàn giao chậm nhất **08/01/2027**
>
> **8 Sprint × 1 tuần · 5 thành viên · 100 ngày công · 800 giờ công**
>
> Người hướng dẫn / Nhà tài trợ: **ThS. Nguyễn Hữu Trung**

**📌 Đọc file này trước, sau đó đọc [CONTRIBUTING.md](CONTRIBUTING.md) để nắm quy tắc Git và làm việc nhóm.**

Tài liệu nguồn: [Kế hoạch WBS Word](docs/01-project-management/KeHoach_WBS_MocAnSpa_ChatBotAI.docx) và [WBS Excel](docs/01-project-management/WBS_MocAnSpa_ChatBotAI.xlsx).

> **Trạng thái repository:** hiện có cấu trúc thư mục, tài liệu hướng dẫn và cấu hình mẫu; chưa có mã ứng dụng, package.json hoặc SQL thực thi. Các chức năng và mốc bên dưới là kế hoạch, chưa phải kết quả đã hoàn thành.

---

## 1. Dự án là gì?

Website giúp khách hàng tra cứu dịch vụ/gói liệu trình của Spa, chọn khung giờ còn trống, đặt/hủy lịch hẹn, mua gói với thanh toán mô phỏng, theo dõi số buổi đã dùng/còn lại và xem lịch sử giao dịch.

Nhân viên spa và quản trị viên quản lý dịch vụ, gói, lịch hẹn, đơn hàng, tài khoản và báo cáo thống kê theo quyền được cấp. Hệ thống có nhắc lịch Email/SMS trong môi trường thử nghiệm.

**Chatbot AI** trả lời dựa trên bộ FAQ được Spa duyệt về dịch vụ, giá, thời lượng, chính sách đặt/hủy và ưu đãi, kết hợp truy xuất tri thức **RAG**. Chatbot hướng dẫn khách sang luồng đặt lịch trên website; khi thiếu thông tin hoặc ngoài phạm vi thì hướng dẫn liên hệ nhân viên. Chatbot **từ chối tư vấn y khoa** và có giới hạn chi tiêu API.

## 2. Tech stack

| Tầng | Công nghệ / định hướng |
|---|---|
| Frontend | **React + TypeScript**, Tailwind CSS |
| Backend | **Node.js**, REST API, Swagger/OpenAPI, JWT và băm mật khẩu; framework/thư viện cụ thể cần chốt |
| Database | **MySQL** **≥8** bảng dữ liệu chuẩn hoá |
| AI | Mô hình Google Gemini API gọi **phía backend** |
| Nhắc lịch | Email/SMS **thử nghiệm**, lưu kết quả gửi |
| Thanh toán | **Mô phỏng**, lưu kết quả và trạng thái đơn |
| Triển khai | **VPS**, tên miền, HTTPS, sao lưu và khôi phục CSDL |
| Công cụ | GitHub(code), Jira, Figma(UI/ UX), Postman (test API) |


## 3. Cấu trúc thư mục

```text
QLDA/
├── frontend/        # Giao diện khách hàng, nhân viên spa và quản trị
├── backend/         # API, nghiệp vụ, chatbot, nhắc lịch
├── database/        # Schema, migration và dữ liệu mẫu MySQL
├── docs/            # Kế hoạch, yêu cầu, thiết kế, kiểm thử, báo cáo
├── tests/           # Postman collection và kiểm thử khi triển khai
├── scripts/         # Script setup, seed, deploy, sao lưu dự kiến
├── README.md
└── CONTRIBUTING.md
```

Chi tiết: [frontend](frontend/README.md), [backend](backend/README.md), [database](database/README.md), [tests](tests/README.md), [scripts](scripts/README.md). Repo hiện chưa có thư mục .github, PR/Issue template hoặc CODEOWNERS.

Chi tiết docs/:

| Thư mục | Nội dung dự kiến | Phụ trách chính |
|---|---|---|
| 01-project-management/ | Tôn chỉ, WBS Word/Excel, Gantt/PERT, Baseline, chi phí/PV/EVM, RACI, rủi ro, truyền thông, Change Request | TV1; TV3 truyền thông/RACI; TV5 rủi ro/DoD |
| 02-requirements/ | Product Backlog ≥25 user story, tiêu chí chấp nhận, phạm vi, quy tắc nghiệp vụ, đối chiếu YC/PF | TV1, TV2 |
| 03-design/ | architecture/, erd/, api/ (Swagger), ui-ux/ (Figma), luồng nhắc lịch/RAG | TV3 Tech Lead/UI/UX; TV2 kiến trúc/ERD/API; TV4 nhắc lịch/RAG |
| 04-testing/ | Test Plan, ≥40 test case, Test Report, 30 câu hỏi chatbot, hồi quy và kết quả UAT | TV5; TV1 tổ chức UAT |
| 05-deployment/ | Cấu hình VPS/HTTPS, cài đặt, Swagger cuối, sao lưu/khôi phục, hướng dẫn sử dụng/quản trị | TV4, TV2, TV1 |
| 06-final-report/ | Báo cáo 10 chương, slide bảo vệ, video demo 5–7 phút, nghiệm thu/bàn giao | Cả nhóm theo WBS; TV3 slide/video |
| meetings/ | Biên bản Planning/Review/Retro, báo cáo tuần, phản hồi Spa | TV1 chủ trì, TV3 ghi biên bản |

## 4. Phân hệ chức năng ↔ yêu cầu ↔ Sprint

Các module nằm ở backend/src/modules/ và frontend/src/features/. Bảng này thể hiện phân công công việc; không có nghĩa mỗi module cần một màn hình riêng.

| Phân hệ | Yêu cầu | Sprint | Backend | Frontend |
|---|---|---|---|---|
| auth – Tài khoản, đăng nhập, ba vai trò | YC01 | S3 | TV2 | TV3 |
| catalog – Danh mục, tìm kiếm/lọc dịch vụ và gói | YC02; quản trị thuộc YC06 | S3, S5 | TV4 | TV3 |
| time-slots – Khung giờ, tài nguyên, giờ trống | YC03 | S4 | TV2 | TV3, TV4 hỗ trợ tích hợp |
| appointments – Đặt/hủy, chống trùng, quản trị và lịch sử lịch hẹn | YC03, YC06, YC10 | S4, S7 | TV2 | TV3 |
| reminders – Nhắc lịch và xác nhận qua Email/SMS thử nghiệm | YC04 | S4 | TV4 | Tích hợp trong luồng lịch hẹn của TV3 |
| orders – Mua gói, đơn hàng, trạng thái và lịch sử đơn | YC05, YC06, YC10 | S5, S7 | TV2; TV4 hỗ trợ tích hợp | TV3 |
| payments – Thanh toán mô phỏng, kết quả và email xác nhận | YC05 | S5 | TV2, TV4 | TV3 |
| treatment-sessions – Số buổi đã dùng/còn lại, xác nhận buổi hoàn tất | YC09 | S5, S7 | TV4, TV2 | TV3 |
| admin – Quản trị tài khoản, phối hợp quản trị dịch vụ/lịch/đơn | YC01, YC06 | S3–S7 | TV4, TV2 theo phân hệ | TV4 tài khoản; TV3 dịch vụ/lịch/đơn |
| reports – Thống kê lịch hẹn, đơn và giá trị đơn | YC07 | S7 | TV4 | TV3 |
| faq – Quản lý FAQ làm nguồn tri thức chatbot | YC08 | S6 | TV2; TV1 chuẩn hóa nội dung | Chưa có task UI FAQ riêng trong WBS |
| ai-chat – Chatbot FAQ/RAG trên website | YC08 | S6; kiểm thử/tối ưu S7 | TV4 LLM/RAG/prompt; TV2 FAQ/log/cache/giới hạn | TV3 |

Yêu cầu phi chức năng theo Word:

| Mã | Nội dung |
|---|---|
| PF01 | Hiệu năng: kiểm thử phản hồi chatbot ≤8 giây, cache và tối ưu truy vấn |
| PF02 | Bảo mật và dữ liệu cá nhân: băm mật khẩu, JWT, phân quyền, bảo vệ dữ liệu/log |
| PF03 | Giao diện responsive; kiểm tra desktop, điện thoại và trình duyệt |
| PF04 | Kiến trúc frontend–API–backend–CSDL, Swagger và xử lý lỗi/ghi log chung |
| PF05 | Vận hành VPS, cấu hình môi trường, sao lưu và khôi phục |

Mục tiêu nghiệm thu: **≥25 user story**, **≥40 test case**, bộ **30 câu hỏi chatbot** với tỷ lệ đúng **≥80%** và phản hồi **≤8 giây**. UAT: **≥5 người dùng, ≥20 lịch đặt, ≥10 đơn gói**.

## 5. Đội ngũ

| Mã | Họ tên | Vai trò | Phạm vi chính |
|---|---|---|---|
| TV1 | Phạm Văn Dương | PM/BA kiêm Scrum Master | Khảo sát, backlog/đặc tả, kế hoạch, chi phí/EVM, Scrum/CCB, FAQ, nghiệm thu/UAT và bàn giao |
| TV2 | Nguyễn Tiến Thịnh | Backend | CSDL, tài khoản/phân quyền, lịch hẹn/chống trùng, đơn/thanh toán mô phỏng, quản trị lịch/đơn, FAQ/log chatbot |
| TV3 | Đỗ Đặng Lâm Vương | **Tech Lead** kiêm Frontend + UI/UX | Điều phối kỹ thuật, thống nhất kiến trúc/công nghệ và quy ước code cùng TV2/TV4, review thay đổi liên phân hệ, phối hợp tích hợp FE/BE; Figma, giao diện, truyền thông/biên bản, slide/video |
| TV4 | Trần Nhựt Tiến | Developer | Khung dự án/chốt công nghệ, danh mục/quản trị tài khoản, Email/SMS, LLM/RAG/prompt, thống kê, VPS/sao lưu, hỗ trợ FE/BE |
| TV5 | Nguyễn Văn Thái | QA | Dữ liệu mẫu, test case, Postman, kiểm thử chức năng/chatbot, DoD, quy ước nhánh/commit, rủi ro và hồ sơ kiểm thử |

TV3 là đầu mối kỹ thuật chung; TV2 phụ trách chuyên môn backend/CSDL, TV4 triển khai khung dự án và các hạng mục AI/nhắc lịch/VPS theo WBS, phối hợp với TV3 khi thống nhất giải pháp. TV1 quản lý tiến độ, phạm vi và phê duyệt thay đổi theo CCB. Vai trò Tech Lead được cập nhật theo phân công mới của nhóm; bảng công việc và giờ công trong hai file Word/Excel vẫn giữ theo kế hoạch hiện có.

Mỗi người **160 giờ = 20 ngày công × 8 giờ**. Sprint lẻ (S1, S3, S5, S7): **24 giờ/người**, làm thứ Hai/Tư/Sáu. Sprint chẵn: **16 giờ/người**, làm thứ Hai/Sáu. Riêng S7 làm ngày 31/12 thay 01/01.

Phân công chi tiết xem cột Tài nguyên trong [WBS Excel](docs/01-project-management/WBS_MocAnSpa_ChatBotAI.xlsx). Cả 5 thành viên đều là Developers trong Scrum và nhận công việc phát triển theo WBS.

## 6. Lịch, mốc và ngân sách

| Sprint | Thời gian | Trọng tâm | Giờ nhóm | WBS Excel |
|---|---|---|---:|---|
| S1 | 16–22/11/2026 | Khởi động, khảo sát | 120 | 1.1 |
| S2 | 23–29/11/2026 | Phân tích, thiết kế | 80 | 1.3 |
| S3 | 30/11–06/12/2026 | Tài khoản, phân quyền, danh mục | 120 | 1.5 |
| S4 | 07–13/12/2026 | Khung giờ, đặt/hủy, nhắc lịch | 80 | 1.7 |
| S5 | 14–20/12/2026 | Mua gói, đơn, thanh toán mô phỏng | 120 | 1.10 |
| S6 | 21–27/12/2026 | Chatbot AI trên website | 80 | 1.12 |
| S7 | 28/12/2026–03/01/2027 | Quản trị, báo cáo, kiểm thử, UAT | 120 | 1.14 |
| S8 | 04–10/01/2027 | Phát hành, bàn giao | 80 | 1.16 |

### Mốc kiểm soát – Git tag đề xuất

| Mốc | Ngày | Nội dung | Git tag đề xuất |
|---|---|---|---|
| M1 | 21/11/2026 | Duyệt tôn chỉ dự án | – |
| M2 | 23/11/2026 | Duyệt kế hoạch cơ sở, lưu Baseline | – |
| M3 | 04/12/2026 | Demo v0.1: tài khoản, ba vai trò, danh mục trên môi trường thử | v0.1.0 |
| M4 | 07/12/2026 | Thuyết trình giữa kỳ, kết quả S1–S3 và bản thảo Chương 1–8 | – |
| Demo S4 | 11/12/2026 | Đặt/hủy, chống trùng lịch, nhắc lịch thử nghiệm | – |
| Demo S5 | 18/12/2026 | Demo v0.2: mua gói, đơn, thanh toán mô phỏng | v0.2.0 |
| Demo S6 | 25/12/2026 | Chatbot FAQ/RAG, log tương tác, khung chat | – |
| M5 | 31/12/2026 | Demo v1.0-rc, UAT với Spa | v1.0.0-rc.1 |
| M6 | 08/01/2027 | Bảo vệ, bàn giao v1.0, hồ sơ và video demo | v1.0.0 |

Tên tag là quy ước đề xuất của repo, chưa xác nhận đã tạo tag hoặc hoàn thành mốc. Nghỉ 01/01/2027; S7 chuyển ngày làm và Review sang **31/12/2026**.

### Ngân sách kế hoạch

| Khoản | Giá trị |
|---|---:|
| Nhân công | 73.000.000đ |
| Chi phí cố định | 14.050.000đ |
| **Ngân sách cơ sở BAC** | **87.050.000đ** |
| Dự phòng 10% BAC | 8.705.000đ |
| **Tổng ngân sách** | **95.755.000đ** |

**Lưu ý mã WBS:** Word dùng Sprint 1.1–1.8 và quản lý xuyên suốt 1.9; Excel xen các mốc và phân bổ quản lý vào từng Sprint. Các tham chiếu WBS trong repo dùng **Excel**, còn nội dung YC/PF lấy từ Word. Xem [bảng đối chiếu](docs/01-project-management/README.md); không trộn hai hệ mã khi cập nhật Jira/MS Project.

## 7. Chạy dự án ở máy local

Hiện có thể clone repo và chuẩn bị cấu hình. **Chưa thể chạy npm install/npm run dev** vì frontend/backend chưa có package.json và mã ứng dụng.

```powershell
# Clone repository
git clone https://github.com/lamvuong08/QLDA.git
cd QLDA

# Tạo cấu hình local, điền giá trị thật theo .env.example
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Nếu đã có .env, giữ cấu hình hiện tại thay vì copy đè. Không commit các file .env.

Khi có mã triển khai, bổ sung lệnh thực tế vào [backend/README.md](backend/README.md), [frontend/README.md](frontend/README.md) và [database/README.md](database/README.md). Trình tự dự kiến:

1. Tạo DB MySQL theo ERD đã duyệt, chạy schema/migration/seed khi có script.
2. Cấu hình và khởi động backend, kiểm tra kết nối CSDL và Swagger.
3. Cấu hình API URL và khởi động frontend.
4. Chạy unit/integration test, Postman, kiểm thử ba vai trò và các luồng nghiệp vụ.

## 8. Quy tắc quan trọng

1. Không code trực tiếp trên main/develop; thay đổi qua nhánh và Pull Request theo quy trình nhóm chốt.
2. Không commit .env, API key, token hoặc mật khẩu; khóa LLM/Email/SMS chỉ cấu hình ở backend.
3. PR gắn **mã WBS Excel + Jira key**, có reviewer phù hợp; không tự approve PR.
4. Thay đổi phạm vi sau Baseline M2 phải ghi Change Request, qua CCB rồi cập nhật kế hoạch/backlog.
5. Task chậm hoặc vướng cần báo trong ngày; cập nhật Jira và giờ thực tế để theo dõi EVM.
6. Chatbot chỉ dùng tri thức Spa đã duyệt, không bịa giá/chính sách, không tư vấn y khoa; ngoài phạm vi thì chuyển liên hệ nhân viên.
7. Kiểm tra chống trùng lịch, số buổi không âm, trạng thái đơn nhất quán; thanh toán mô phỏng và Email/SMS thử nghiệm theo phạm vi.

## 9. Liên hệ

- **TV1 – Phạm Văn Dương:** tiến độ, phạm vi, backlog, lịch họp, Baseline, CCB, UAT và nghiệm thu.
- **TV2 – Nguyễn Tiến Thịnh:** kiến trúc, API, CSDL, bảo mật/phân quyền, lịch hẹn và đơn.
- **TV3 – Đỗ Đặng Lâm Vương (Tech Lead):** đầu mối kỹ thuật, thống nhất kiến trúc/công nghệ và quy ước code cùng TV2/TV4, review liên phân hệ, phối hợp tích hợp FE/BE; Figma, giao diện và biên bản.
- **TV4 – Trần Nhựt Tiến:** triển khai khung dự án, phối hợp TV3 chốt công nghệ; chatbot/RAG, nhắc lịch, thống kê và VPS.
- **TV5 – Nguyễn Văn Thái:** test case, dữ liệu mẫu, báo cáo lỗi và tiêu chí chất lượng.
