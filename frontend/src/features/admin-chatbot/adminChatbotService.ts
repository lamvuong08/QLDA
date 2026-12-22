import { validateFaq } from './adminChatbot.ts';
import type { FaqDraft, FaqEntry, Interaction } from './adminChatbot.ts';
import { createAdminChatbotFixtures } from './adminChatbotMock.ts';

export type AssistantSnapshot = { enabled: boolean; faqs: FaqEntry[]; logs: Interaction[] };

// Replace this adapter when the Admin API contract becomes available.
export function createAdminChatbotDemo(
  wait = () => new Promise<void>(resolve => setTimeout(resolve, 350)),
  now = Date.now,
) {
  const { faqs, logs } = createAdminChatbotFixtures(now());
  let enabled = true;
  let nextId = faqs.length + 1;
  const snapshot = (): AssistantSnapshot => ({
    enabled, faqs: faqs.map(item => ({ ...item })), logs: logs.map(item => ({ ...item })),
  });
  const findFaq = (id: number) => {
    const item = faqs.find(entry => entry.id === id);
    if (!item) throw new Error('FAQ_NOT_FOUND');
    return item;
  };

  return {
    async load() {
      await wait();
      return snapshot();
    },
    async saveFaq(draft: FaqDraft, id?: number) {
      await wait();
      const { errors, values } = validateFaq(draft, faqs, id);
      if (Object.keys(errors).length) throw new Error('INVALID_FAQ');
      const updatedAt = new Date(now()).toISOString();
      if (id === undefined) faqs.push({ ...values, id: nextId++, updatedAt });
      else Object.assign(findFaq(id), values, { updatedAt });
      return snapshot();
    },
    async setFaqVisibility(id: number, visible: boolean) {
      await wait();
      Object.assign(findFaq(id), { visible, updatedAt: new Date(now()).toISOString() });
      return snapshot();
    },
    async setEnabled(next: boolean) {
      await wait();
      enabled = next;
      return snapshot();
    },
  };
}
