import { listBookableServices } from '../booking/booking.api';
import { treatmentPackages } from '../packages/data';
import { chatMockEnabled } from './chatbotModel';
import { mockChatReply } from './chatbotMock';

export const chatbotAvailable = chatMockEnabled(import.meta.env.DEV, import.meta.env.VITE_CHATBOT_MOCK_ENABLED);

// No chat endpoint is available. Only the public service catalog makes a real API request.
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
  return mockChatReply(question, treatmentPackages, () => listBookableServices(undefined, signal));
}
