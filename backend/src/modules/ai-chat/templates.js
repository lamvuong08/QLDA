/** QLDA-25: fixed replies (see prompts/response-templates.md). Kept in sync with the FE chat (QLDA-37). */
export const SPA_NAME = 'An Mộc Spa';

export const TEMPLATES = Object.freeze({
  medical: `Mình không thể chẩn đoán hoặc đưa ra phương pháp điều trị y khoa. Bạn vui lòng tham khảo ý kiến bác sĩ hoặc chuyên gia y tế. Nếu muốn, bạn có thể trao đổi thêm với nhân viên ${SPA_NAME} trước khi đặt lịch.`,
  outside: `Hiện tại mình chỉ hỗ trợ các thông tin liên quan đến dịch vụ và đặt lịch tại ${SPA_NAME}. Bạn có thể liên hệ nhân viên để được hỗ trợ thêm.`,
  handoff: `Mình chưa có thông tin chính xác về nội dung này. Bạn vui lòng liên hệ nhân viên ${SPA_NAME} để được hỗ trợ nhé.`,
  greeting: 'Chào bạn! Bạn muốn hỏi về dịch vụ, giá, gói liệu trình hay cách đặt lịch?',
});

export const REPLY_KINDS = Object.freeze(['answer', 'outside', 'medical', 'handoff']);
