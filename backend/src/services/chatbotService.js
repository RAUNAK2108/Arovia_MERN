import { ChatbotConversation } from '../models/ChatbotConversation.js';
import { NotFoundError, ValidationAppError } from '../utils/errors.js';
import { chatbotReply } from './aiServiceClient.js';

const LANGUAGE_NAMES = { en: 'English', hi: 'Hindi', mr: 'Marathi' };

async function getOrCreate(userId, conversationId) {
  if (conversationId) {
    const conversation = await ChatbotConversation.findOne({ _id: conversationId, userId });
    if (!conversation) throw new NotFoundError('Conversation not found.');
    return conversation;
  }
  return ChatbotConversation.create({ userId, messages: [] });
}

export async function sendMessage(userId, { conversationId, message, language }) {
  if (!message || !message.trim()) throw new ValidationAppError('message is required.');
  const conversation = await getOrCreate(userId, conversationId);

  // History must be captured BEFORE the current message is pushed onto
  // the conversation. The AI service appends `message` itself as the
  // final user turn (see aiServiceClient.chatbotReply / the Python
  // provider's `messages.append({"role": "user", "content": message})`),
  // so if the just-pushed message were included here too it would be
  // sent to the LLM twice in the same request.
  const recentHistory = conversation.messages
    .slice(-10)
    .map((m) => ({ role: m.role.toLowerCase(), content: m.content }));

  conversation.messages.push({ role: 'USER', content: message });

  // Node sends only the conversation context needed — no PII beyond
  // what's already in the chat itself — to the stateless Python service,
  // and persists the result. Same pattern as triage.
  const aiResult = await chatbotReply(message, {
    history: recentHistory,
    language: LANGUAGE_NAMES[language] || null,
  });

  conversation.messages.push({ role: 'ASSISTANT', content: aiResult.reply });
  await conversation.save();
  return conversation;
}

export async function listMessages(conversationId, userId, { page = 1, pageSize = 50 }) {
  const conversation = await ChatbotConversation.findOne({ _id: conversationId, userId });
  if (!conversation) throw new NotFoundError('Conversation not found.');
  const start = Math.max(0, conversation.messages.length - page * pageSize);
  const end = conversation.messages.length - (page - 1) * pageSize;
  return { items: conversation.messages.slice(start, end), total: conversation.messages.length, page, pageSize };
}
