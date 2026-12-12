# QLDA-29 Test Cases

Điều kiện: V3 test riêng, seed DEMO29 và fixture hidden của integration. HTTP dùng Supertest; không JWT cho catalog. Mỗi bài có thể kiểm tra nhiều tình huống; số dòng bảng không phải tổng bài Node.

| ID | Input/tiền điều kiện | Bước | Kết quả mong đợi | Nơi kiểm tra |
|---|---|---|---|---|
| C01 | Category active | GET list/detail |200, đúng ID/tên |HTTP,MySQL,Postman |
| C02 | Category hidden | GET detail |404 |MySQL |
| S01 | Service active, category active | GET list/detail |200, đủ public fields/giá string |MySQL,Postman |
| S02 | Service hoặc category hidden | GET detail/list |404 hoặc không có trong list |MySQL |
| S03 | search cham soc, khoảng trắng thừa | GET services |3 dịch vụ demo Chăm sóc |MySQL,Postman |
| S04 | search %_! | GET services |Match literal, không khớp toàn bộ |MySQL |
| S05 | category,price,duration kết hợp | GET services |Cận bao gồm, đúng mọi điều kiện |MySQL,Postman |
| S06 | price asc/desc,duration trùng | GET services |Sort đúng, tie ID ASC |MySQL,Postman |
| S07 | page1/2 limit2 | GET services |COUNT đúng, không lặp ID |MySQL,Postman |
| S08 | search không match/page vượt | GET services/packages |200,data=[],total đúng |HTTP,MySQL,Postman |
| P01 | Package active, cha active | GET packages/detail |200, giá toàn gói, duration dịch vụ |MySQL,Postman |
| P02 | Package/service/category hidden | GET packages/detail |Không lộ tài nguyên |MySQL |
| P03 | sessions,service,category,price,duration | GET packages |Đúng giao bộ lọc |MySQL,Postman |
| V01 | ID0/âm/chuỗi/vượt INT | GET detail |400 |Unit,HTTP,MySQL |
| V02 | ID không tồn tại | GET detail |404 |HTTP,MySQL,Postman |
| V03 | page0,limit101,NaN,Infinity,giá âm | GET list |400 |Unit,HTTP,Postman |
| V04 | min>max cho price/duration/sessions | GET list |400 |Unit,MySQL,Postman |
| V05 | Tham số lặp/array/unknown/sort sai | GET list |400 trước repository |Unit,HTTP,Postman |
| V06 | Tiền có 2 chữ số thập phân tối đa | Validate |Giữ exactstring, so min/max BigInt |Unit |
| X01 | SQL-looking search/sort | GET list |Searchliteral200/empty, sort400 |Unit,MySQL,Postman |
| X02 | DB ném lỗi có secret/SQL | GET list |500 đã ẩn lỗi |HTTP |
| X03 | Không token | GET6endpoints |Đều public |HTTP,MySQL,Postman |
| X04 | POST service | Gửi body |404, không CRUD ngoài scope |HTTP |
| X05 | Đọc catalog | COUNT đơn/lịch/payment |Không phát sinh bản ghi |MySQL |
| D01 | Seed đã có | Chạy seed tuần tự2lần |Không nhân bản 9dịch vụ |MySQL |
| R01 | QLDA-28 nguyên bản | Chạy lại đủ tests |37pass |Unit,HTTP,MySQL |

Postman nhóm10 hidden cần fixture tay riêng, chưa chạy bằng Newman. GUI Postman/Desktop walkthrough và tích hợp Frontend do người dùng thực hành sau, không đánh dấu PASS trước.
