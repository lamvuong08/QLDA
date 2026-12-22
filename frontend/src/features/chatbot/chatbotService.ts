import { listBookableServices } from '../booking/booking.api';
import { publicPackagesApi } from '../packages/packages.api';
import { chatMockEnabled } from './chatbotModel';
import { mockChatReply } from './chatbotMock';

export const chatbotAvailable = chatMockEnabled(import.meta.env.DEV, import.meta.env.VITE_CHATBOT_MOCK_ENABLED);

// The conversation uses local rules with live catalog data loaded on demand.
export async function getChatReply(question: string, signal: AbortSignal) {
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, 800 + Math.floor(Math.random() * 701));
    signal.addEventListener('abort', abort, { once: true });
  });
  signal.throwIfAborted();
  return mockChatReply(question, () => publicPackagesApi.listAll(signal), () => listBookableServices(undefined, signal));
}
