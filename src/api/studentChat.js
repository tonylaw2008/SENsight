import { supabase } from './supabaseClient';

export const DEFAULT_STUDENT_CHAT_DISCLAIMER =
  '本回覆由 AI 根據系統紀錄生成，僅供參考，最終判斷須由專業人員作出。';

/** Remove inline disclaimer fragments; UI shows disclaimer once at panel footer. */
export function stripStudentChatDisclaimer(text, disclaimer = DEFAULT_STUDENT_CHAT_DISCLAIMER) {
  if (!text?.trim()) return text || '';
  let out = text;
  const fragments = [
    disclaimer,
    '本回覆由 AI 根據系統紀錄生成，僅供參考，最終判斷須由專業人員作出。',
    '本回覆由 AI 根據系統紀錄生成',
    '僅供參考，最終判斷須由專業人員作出。',
  ];
  for (const f of fragments) {
    if (f) out = out.split(f).join('');
  }
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

function emptyChatHistory() {
  return {
    conversation_id: null,
    conversation_summary: '',
    messages: [],
    disclaimer: DEFAULT_STUDENT_CHAT_DISCLAIMER,
  };
}

function isMissingChatTableError(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === 'PGRST205'
    || code === '42P01'
    || msg.includes('student_chat')
    || msg.includes('does not exist')
    || msg.includes('schema cache')
    || msg.includes('relation')
  );
}

/** Load persisted chat via Supabase RLS (no custom API route required). */
export async function fetchStudentChatHistory(studentId) {
  const { data: conversation, error: convError } = await supabase
    .from('student_chat_conversations')
    .select('id, conversation_summary, updated_at')
    .eq('student_id', studentId)
    .maybeSingle();

  if (convError) {
    if (isMissingChatTableError(convError)) {
      return { ...emptyChatHistory(), setupRequired: true };
    }
    throw new Error(convError.message || '載入對話失敗');
  }

  if (!conversation) {
    return emptyChatHistory();
  }

  const { data: messages, error: msgError } = await supabase
    .from('student_chat_messages')
    .select('id, role, content, created_at')
    .eq('conversation_id', conversation.id)
    .order('created_at', { ascending: true })
    .limit(100);

  if (msgError) {
    if (isMissingChatTableError(msgError)) {
      return { ...emptyChatHistory(), setupRequired: true };
    }
    throw new Error(msgError.message || '載入對話訊息失敗');
  }

  return {
    conversation_id: conversation.id,
    conversation_summary: conversation.conversation_summary || '',
    messages: (messages || []).map((m) => ({
      id: m.id,
      role: m.role === 'assistant' ? 'bot' : 'user',
      text: m.content,
      created_at: m.created_at,
    })),
    disclaimer: DEFAULT_STUDENT_CHAT_DISCLAIMER,
  };
}

export async function checkStudentChatApiReady() {
  const baseUrl = import.meta.env.VITE_API_URL || '';
  try {
    const response = await fetch(`${baseUrl}/api/health`);
    if (!response.ok) return { ready: false, reason: 'api_unreachable' };
    const data = await response.json();
    if (data.features?.includes('student_chatbot')) {
      return { ready: true };
    }
    return { ready: false, reason: 'api_outdated' };
  } catch {
    return { ready: false, reason: 'api_unreachable' };
  }
}
