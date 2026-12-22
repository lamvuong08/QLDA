import type { BookingService } from '../booking/booking.api.ts';
import { packagePrice, packageValidityLabel } from '../packages/packagePresentation.ts';
import type { TreatmentPackage } from '../packages/packages.api.ts';
import type { ChatAction, ChatReply } from './chatbotModel.ts';

type PackageSummary = Pick<TreatmentPackage, 'id' | 'name' | 'priceValue' | 'sessions' | 'minutesPerSession' | 'validityDays'>;
export const outsideReply: ChatReply = {
  kind: 'outside',
  text: 'Hiện tại mình chỉ hỗ trợ các thông tin liên quan đến dịch vụ và đặt lịch tại An Mộc Spa. Bạn có thể liên hệ nhân viên để được hỗ trợ thêm.',
};

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
const contains = (text: string, phrase: string) => ` ${text} `.includes(` ${phrase} `);

// Local rules for the prototype. Catalog values come from the existing application.
export async function mockChatReply(input: string, loadPackages: () => Promise<readonly PackageSummary[]>, loadServices: () => Promise<BookingService[]>): Promise<ChatReply> {
  const question = normalize(input);
  if (/\b(y khoa|y te|chan doan|chua benh|dieu tri|benh|thuoc|mang thai|trieu chung|bac si|chong chi dinh|dau lung)\b/.test(question)) {
    return { kind: 'medical', text: 'Mình không thể chẩn đoán hoặc đưa ra phương pháp điều trị y khoa. Bạn vui lòng tham khảo ý kiến của chuyên gia y tế để được tư vấn phù hợp.' };
  }
  if (/\b(huy|chinh sach)\b/.test(question) && /\b(lich|hen)\b/.test(question)) {
    return {
      text: 'Bạn có thể mở Lịch của tôi, chọn lịch hẹn và kiểm tra nút Hủy lịch hẹn. Nút này chỉ xuất hiện nếu lịch còn đủ điều kiện hủy. Nếu cần hỗ trợ thêm, bạn có thể hỏi nhân viên An Mộc Spa.',
      actions: [{ kind: 'appointments' }],
    };
  }
  if (/\b(thanh toan|tra tien|tra phi|mua goi)\b/.test(question)) {
    return { text: 'Bạn thanh toán tại quầy khi đến An Mộc Spa. Nếu muốn mua gói liệu trình, bạn có thể nhờ nhân viên tại quầy tư vấn và làm thủ tục.', actions: [{ kind: 'packages' }] };
  }
  // “Gói” and “gội” both normalize to “goi”. Keep hair-wash questions on the service path.
  const packageQuestion = normalize(input.replace(/gội|gọi/gi, ' '));
  if (/\b(?:lieu trinh|goi(?! dau\b))\b/.test(packageQuestion)) {
    const packages = await loadPackages();
    const selectedPackage = packages.find(item => contains(question, normalize(item.name)));
    const actions: ChatAction[] = [{ kind: 'packages' }];
    if (!packages.length) return { text: 'Hiện chưa có gói liệu trình nào trong danh mục.', actions };
    if (selectedPackage) actions.unshift({ kind: 'package', id: selectedPackage.id });
    return {
      text: [selectedPackage
        ? `${selectedPackage.name}: ${selectedPackage.sessions} buổi, ${selectedPackage.minutesPerSession} phút/buổi · ${packagePrice(selectedPackage)}. ${packageValidityLabel(selectedPackage)}`
        : `Các gói trong danh mục: ${packages.map(item => item.name).join(', ')}.`,
      'Gói được tư vấn, mua và thanh toán tại quầy. Bạn có thể xem chi tiết gói trên website.'].join('\n\n'),
      actions,
    };
  }
  const booking = /\b(dat lich|dat hen|hen lich|book)\b/.test(question);
  const serviceTopic = /\b(dich vu|massage|cham soc|goi dau|duong sinh|thu gian|triet long)\b/.test(question);
  const pricing = /\b(gia|bao nhieu|chi phi|bao lau|thoi luong|may phut)\b/.test(question);
  const greeting = /\b(xin chao|chao|hello|hi)\b/.test(question);
  if (greeting && !booking && !serviceTopic && !pricing) return { text: 'Chào bạn! Bạn muốn hỏi về dịch vụ, giá, gói liệu trình hay cách đặt lịch?' };
  if (booking || serviceTopic || pricing) {
    const general: ChatReply = {
      text: booking
        ? 'Bạn chọn dịch vụ, ngày và khung giờ còn trống. Hãy đăng nhập tài khoản khách hàng để xác nhận lịch hẹn.'
        : 'Bạn có thể xem giá và thời lượng trong danh mục. Cho mình biết tên dịch vụ bạn quan tâm để xem thông tin cụ thể nhé.',
      actions: [{ kind: 'services' }],
    };
    if (/^(huong dan dat lich|dat lich|dat lich nhu the nao)$/.test(question)) return general;
    const services = await loadServices();
    const named = services.filter(item => contains(question, normalize(item.title)));
    const corresponding = named.length
      ? named.filter(item => !named.some(other => item !== other && normalize(other.title) !== normalize(item.title) && contains(normalize(other.title), normalize(item.title))))
      : services.filter(item => contains(question, normalize(item.categoryLabel)));
    const genericCatalog = /^(tu van dich vu|danh sach dich vu|co nhung dich vu nao|gia dich vu|thoi luong dich vu|bao gia|gia|thoi luong)$/.test(question);
    const matches = genericCatalog ? services : corresponding;
    if (!matches.length) return booking || serviceTopic || genericCatalog ? general : outsideReply;
    return {
      text: booking ? general.text : 'Đây là giá và thời lượng của các dịch vụ phù hợp trong danh mục.',
      services: matches.slice(0, 3),
      actions: genericCatalog || matches.length > 1 ? general.actions : undefined,
    };
  }
  return outsideReply;
}
