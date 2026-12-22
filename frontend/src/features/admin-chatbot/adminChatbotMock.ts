import type { FaqEntry, Interaction } from './adminChatbot.ts';

type FaqSeed = Pick<FaqEntry, 'question' | 'answer' | 'category'> & { visible?: boolean };
const faqSeeds: FaqSeed[] = [
  { category: 'services', question: 'Spa cung cấp những dịch vụ nào?', answer: 'Mở mục Dịch vụ để xem các dịch vụ hiện có, giá và thời lượng của từng dịch vụ.' },
  { category: 'booking', question: 'Làm thế nào để đặt lịch?', answer: 'Chọn dịch vụ, ngày và khung giờ còn trống trong mục Đặt lịch. Đăng nhập tài khoản khách hàng để xác nhận.' },
  { category: 'booking', question: 'Tôi có thể thay đổi lịch hẹn không?', answer: 'Mở Lịch của tôi để kiểm tra lịch đã đặt và các thao tác khả dụng. Nếu cần đổi lịch, hãy nhờ nhân viên hỗ trợ.' },
  { category: 'policies', question: 'Làm thế nào để hủy lịch?', answer: 'Chọn lịch hẹn trong Lịch của tôi. Nút Hủy lịch hẹn xuất hiện khi lịch còn đủ điều kiện hủy.' },
  { category: 'packages', question: 'Tôi có thể mua gói liệu trình ở đâu?', answer: 'Bạn có thể xem thông tin gói trên website. Nhân viên sẽ tư vấn, lập đơn và hỗ trợ thanh toán tại quầy.' },
  { category: 'payment', question: 'Tôi có thể thanh toán bằng hình thức nào?', answer: 'Spa nhận thanh toán tại quầy. Website chưa hỗ trợ thanh toán trực tuyến. Bạn có thể hỏi nhân viên về các hình thức thanh toán được chấp nhận.' },
  { category: 'packages', question: 'Làm thế nào để xem số buổi còn lại?', answer: 'Đăng nhập và mở mục Gói và đơn hàng của tôi để xem các gói đã mua và số buổi còn lại.' },
  { category: 'general', question: 'Tôi có thể liên hệ nhân viên bằng cách nào?', answer: 'Xem mục Liên hệ trên website An Mộc Spa để kiểm tra thông tin đang được công bố, hoặc hỏi nhân viên tại quầy.', visible: false },
];

// Synthetic examples only. Neither this file nor the adapter collects customer conversations.
const logSeeds: Omit<Interaction, 'code' | 'time'>[] = [
  { status: 'success', question: 'Tôi muốn đặt lịch massage.', reply: faqSeeds[1].answer, durationMs: 980 },
  { status: 'success', question: 'Gói liệu trình mua ở đâu?', reply: faqSeeds[4].answer, durationMs: 1120 },
  { status: 'outside', question: 'Dự báo thời tiết ngày mai thế nào?', reply: 'Mình hỗ trợ thông tin về dịch vụ và đặt lịch tại An Mộc Spa.', durationMs: 860 },
  { status: 'success', question: 'Tôi xem số buổi còn lại ở đâu?', reply: faqSeeds[6].answer, durationMs: 1040 },
  { status: 'error', question: 'Tôi muốn xem giá dịch vụ.', reply: 'Hiện tại mình chưa thể phản hồi. Bạn vui lòng thử lại sau.', errorMessage: 'Dữ liệu danh mục tạm thời chưa tải được.' },
  { status: 'success', question: 'Tôi có thể hủy lịch đã đặt ở đâu?', reply: faqSeeds[3].answer, durationMs: 1090 },
  { status: 'success', question: 'Có thể thanh toán tại spa không?', reply: faqSeeds[5].answer },
];

export function createAdminChatbotFixtures(now: number) {
  return {
    faqs: faqSeeds.map((item, index): FaqEntry => ({
      ...item, visible: item.visible ?? true, id: index + 1, updatedAt: new Date(now - (index + 1) * 86_400_000).toISOString(),
    })),
    logs: logSeeds.map((item, index): Interaction => ({
      ...item, code: `TT-${String(logSeeds.length - index).padStart(3, '0')}`,
      time: new Date(now - (index + 1) * 14_400_000).toISOString(),
    })),
  };
}
