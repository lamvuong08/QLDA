import spaRoom from '../../assets/home/spa-room.png';
import aboutRoom from '../../assets/home/about-room.png';
import massage from '../../assets/home/massage.png';
import skincare from '../../assets/home/skincare.png';
import hairSpa from '../../assets/home/hair-spa.png';

export const homeImages = { spaRoom, aboutRoom };

export const highlights = [
  { label: '01 / THƯ GIÃN', title: 'Chăm sóc theo nhu cầu', description: 'Chọn dịch vụ phù hợp với bạn.' },
  { label: '02 / MINH BẠCH', title: 'Giá và thời lượng rõ ràng', description: 'Xem thông tin trước khi đặt lịch.' },
  { label: '03 / THUẬN TIỆN', title: 'Đặt lịch trực tuyến', description: 'Chủ động lựa chọn khung giờ.' },
];

export const services = [
  { id: 'massage', title: 'Massage thư giãn', description: '60 phút · Toàn thân', price: '450.000 đ', image: massage, alt: 'Liệu pháp massage lưng trong không gian spa' },
  { id: 'cham-soc-da', title: 'Chăm sóc da cơ bản', description: '75 phút · Da mặt', price: '550.000 đ', image: skincare, alt: 'Chuyên viên chăm sóc da mặt cho khách hàng' },
  { id: 'goi-duong-sinh', title: 'Gội đầu dưỡng sinh', description: '45 phút · Thư giãn', price: '280.000 đ', image: hairSpa, alt: 'Khách hàng thư giãn với dịch vụ gội đầu dưỡng sinh' },
];

export const packages = [
  { label: 'MASSAGE', title: 'An nhiên 5 buổi', duration: '5 × 60 phút', price: '1.990.000 đ' },
  { label: 'CHĂM SÓC DA', title: 'Rạng rỡ 6 buổi', duration: '6 × 75 phút', price: '2.850.000 đ' },
  { label: 'DƯỠNG SINH', title: 'Thư thái 4 buổi', duration: '4 × 45 phút', price: '990.000 đ' },
];

export const experiences = [
  { label: '01', title: 'Không gian thư thái', description: 'Tông màu dịu nhẹ, cảm giác gần gũi thiên nhiên.' },
  { label: '02', title: 'Chăm sóc theo sở thích', description: 'Lựa chọn dịch vụ và thời lượng theo nhu cầu.' },
  { label: '03', title: 'Chủ động lịch hẹn', description: 'Xem khung giờ, xác nhận và theo dõi lịch đã đặt.' },
];

export const bookingSteps = [
  { label: 'BƯỚC 01', title: 'Chọn dịch vụ', description: 'Xem giá và thời lượng.' },
  { label: 'BƯỚC 02', title: 'Chọn ngày và giờ', description: 'Chọn khung giờ còn trống.' },
  { label: 'BƯỚC 03', title: 'Xác nhận lịch hẹn', description: 'Kiểm tra và theo dõi lịch.' },
];

export const faqs = [
  { question: 'Tôi có thể đặt lịch trực tuyến không?', answer: 'Có. Chọn dịch vụ, ngày và khung giờ còn trống rồi xác nhận lịch.' },
  { question: 'Tôi có thể xem giá trước khi đặt lịch không?', answer: 'Giá và thời lượng được hiển thị trong danh mục và trang chi tiết dịch vụ.' },
  { question: 'Tôi theo dõi lịch hẹn và gói liệu trình ở đâu?', answer: 'Đăng nhập để xem lịch hẹn, gói đã mua và thông tin sử dụng.' },
];
