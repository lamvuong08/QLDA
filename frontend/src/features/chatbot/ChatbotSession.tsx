import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { chatIdentity, maxChatLength } from './chatbotModel';
import type { ChatHistoryTurn, ChatReply } from './chatbotModel';
import { chatErrorMessage, chatbotAvailable, getChatReply } from './chatbotService';

export type ChatMessage = { time: Date } & (
  | { sender: 'user'; text: string }
  | { sender: 'assistant'; reply: ChatReply; retry?: string }
);

function useConversation(identity: string | null, restoring: boolean) {
  const [owner, setOwner] = useState(identity);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);

  if (!restoring && owner !== identity) {
    setOwner(identity);
    setOpen(false);
    setDraft('');
    setMessages([]);
    setPending(false);
  }

  useLayoutEffect(() => () => {
    request.current?.abort();
    request.current = null;
  }, [owner]);

  function reset() {
    request.current?.abort();
    request.current = null;
    setPending(false);
    setDraft('');
    setMessages([]);
  }

  useEffect(() => {
    // A document restored from the browser's back-forward cache must not reveal old chat.
    const leave = () => { reset(); setOpen(false); };
    window.addEventListener('pagehide', leave);
    return () => window.removeEventListener('pagehide', leave);
  }, []);

  async function send(value: string, retry = false) {
    const text = value.trim();
    if (!chatbotAvailable || !text || text.length > maxChatLength || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    if (!retry) setDraft('');
    setPending(true);
    setMessages(previous => retry ? previous.slice(0, -1) : [...previous, { sender: 'user', text, time: new Date() }]);
    try {
      const history: ChatHistoryTurn[] = [];
      for (let index = 0; index < messages.length; index++) {
        const user = messages[index];
        const assistant = messages[index + 1];
        if (user.sender === 'user' && assistant?.sender === 'assistant' && !assistant.retry) {
          history.push({ role: 'user', text: user.text }, { role: 'model', text: assistant.reply.text });
          index++;
        }
      }
      const reply = await getChatReply(text, history.slice(-8), controller.signal);
      if (!controller.signal.aborted) setMessages(previous => [...previous, { sender: 'assistant', reply, time: new Date() }]);
    } catch (error) {
      if (!controller.signal.aborted) setMessages(previous => [...previous, { sender: 'assistant', reply: { text: chatErrorMessage(error) }, retry: text, time: new Date() }]);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  return { messages, open, setOpen, draft, setDraft, pending, reset, send };
}

const ChatbotContext = createContext<ReturnType<typeof useConversation> | null>(null);

export function ChatbotSession({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const identity = chatIdentity(status, user);
  const conversation = useConversation(identity, status === 'loading');
  return <ChatbotContext.Provider value={identity ? conversation : null}>{children}</ChatbotContext.Provider>;
}

export const useChatbot = () => useContext(ChatbotContext);
