import React, { useState, useRef, useEffect, useCallback } from 'react';
import { MessageSquare, X, Send, Loader2, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { invokeLLM } from '@/api/integrations';
import useDemoUser from '@/lib/demoUser';
import { stripLlmThinking } from '@/lib/stripLlmThinking';
import RichMarkdown from '@/components/ui/RichMarkdown';

import { ROLE_LABELS } from '@/lib/constants';

const MAX_CHAT_MESSAGES = 10;
const EMPTY_BOT_FALLBACK = '抱歉，未能產生回覆，請重新提問。';

/** Plain pre-wrap for structured lists; markdown breaks bullet alignment in narrow chat bubbles. */
function BotMessageContent({ text, showCursor }) {
  const usePlainLayout = /【結果】共\s*\d+\s*人/.test(text) || text.includes('\n• ');

  if (usePlainLayout) {
    return (
      <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
        {text}
        {showCursor && (
          <span className="inline-block w-1.5 h-4 ml-0.5 bg-primary/60 animate-pulse align-middle" />
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <RichMarkdown className="[&_h1]:text-sm [&_h2]:text-sm [&_h3]:text-xs [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1">
        {text}
      </RichMarkdown>
      {showCursor && (
        <span className="inline-block w-1.5 h-4 ml-0.5 bg-primary/60 animate-pulse align-middle" />
      )}
    </div>
  );
}

function buildHistoryForApi(msgs) {
  return (msgs || [])
    .slice(1)
    .filter((m) => m.text?.trim())
    .map((m) => ({ role: m.role, text: m.text.trim() }));
}

// Role-specific quick suggestions
const ROLE_SUGGESTIONS = {
  principal:           ['全校有誰需要輪椅？', '有誰有食物過敏？', '哪些學生有癲癇紀錄？'],
  vice_principal:      ['有誰有食物過敏？', '哪些學生有吞嚥困難？', '誰有癲癇紀錄？'],
  assistant_principal: ['有誰有食物過敏？', '哪些學生有吞嚥困難？', '誰有癲癇紀錄？'],
  admin:               ['有誰有食物過敏？', '誰有癲癇紀錄？', '哪些學生需要輪椅？'],
  subject_head:        ['哪些學生有自閉症？', '陳大文的學業表現如何？', '有誰有食物過敏？'],
  class_teacher:       ['我班有誰需要輪椅？', '陳大文有什麼飲食禁忌？', '2A班有誰有藥物過敏？'],
  subject_teacher:     ['陳大文的學業表現如何？', '哪些學生有自閉症？', '有誰有食物過敏？'],
  pt:                  ['誰需要輪椅？', '陳大文的物理治療目標是什麼？', '哪些學生有大肌肉訓練需求？'],
  ot:                  ['誰需要職業治療？', '陳大文的職業治療目標是什麼？', '哪些學生有自閉症？'],
  st:                  ['誰有吞嚥困難？', '陳大文的言語治療目標是什麼？', '哪些學生有溝通障礙？'],
  social_worker:       ['誰的家庭需要社工跟進？', '陳大文的家庭背景如何？', '哪些學生有情緒問題？'],
  ta:                  ['有誰需要特別飲食協助？', '有誰有食物過敏？', '誰有吞嚥困難？'],
  janitor:             ['今日有誰需要輪椅通道？', '有誰有食物過敏？', '誰有癲癇紀錄？'],
};

export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(null);
  const [conversationSummary, setConversationSummary] = useState('');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const endRef = useRef(null);
  const messagesRef = useRef(null);
  const summaryRef = useRef('');
  const { currentRole, userName } = useDemoUser();

  const roleLabel = ROLE_LABELS[currentRole] || currentRole;
  const suggestions = ROLE_SUGGESTIONS[currentRole] || ROLE_SUGGESTIONS.class_teacher;

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    summaryRef.current = conversationSummary;
  }, [conversationSummary]);

  const summarizeDropped = useCallback(async (dropped, priorSummary) => {
    if (!dropped.length) return priorSummary;
    try {
      const result = await invokeLLM({
        action: 'chat_summarize',
        payload: {
          messages: dropped.map((m) => ({ role: m.role, text: m.text })),
          priorSummary: priorSummary || '',
        },
      });
      return typeof result === 'string' ? result : priorSummary;
    } catch (e) {
      console.error('Failed to summarize chat history:', e);
      return priorSummary;
    }
  }, []);

  const trimWithSummary = useCallback(async (list) => {
    if (!list || list.length <= MAX_CHAT_MESSAGES + 1) {
      return { messages: list, summary: summaryRef.current };
    }
    const greeting = list[0];
    const dropped = list.slice(1, list.length - MAX_CHAT_MESSAGES);
    const kept = list.slice(-MAX_CHAT_MESSAGES);
    const newSummary = await summarizeDropped(dropped, summaryRef.current);
    summaryRef.current = newSummary;
    setConversationSummary(newSummary);
    return { messages: [greeting, ...kept], summary: newSummary };
  }, [summarizeDropped]);

  useEffect(() => {
    if (open && !messages) {
      setMessages([{
        role: 'bot',
        text: `你好，${userName}！我是SEN智能查詢助理。\n\n根據你的角色權限（${roleLabel}），你可以查詢相關學生的醫療、治療及學習資料。\n\n你可以直接輸入問題，例如：「${suggestions[0]}」`
      }]);
    }
  }, [open, messages, currentRole, userName, roleLabel, suggestions]);

  useEffect(() => {
    setMessages(null);
    setConversationSummary('');
    summaryRef.current = '';
  }, [currentRole]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async () => {
    if (!input.trim() || loading || streaming) return;
    const userMsg = input.trim();
    setInput('');

    setLoading(true);

    const prev = messagesRef.current || [];
    const withUser = [...prev, { role: 'user', text: userMsg }];
    const { messages: windowed, summary } = await trimWithSummary(withUser);
    messagesRef.current = windowed;
    setMessages(windowed);

    const historyForApi = buildHistoryForApi(windowed);
    const historyWithoutCurrent = historyForApi.at(-1)?.role === 'user'
      ? historyForApi.slice(0, -1)
      : historyForApi;

    const appendBotMessage = (text) => {
      setMessages((p) => {
        const next = [...(p || []), { role: 'bot', text }];
        const result = next.length <= MAX_CHAT_MESSAGES + 1
          ? next
          : [next[0], ...next.slice(-MAX_CHAT_MESSAGES)];
        messagesRef.current = result;
        return result;
      });
    };

    const updateLastBotMessage = (text) => {
      setMessages((p) => {
        if (!p?.length) return p;
        const updated = [...p];
        const lastIdx = updated.length - 1;
        if (updated[lastIdx]?.role === 'bot') {
          updated[lastIdx] = { ...updated[lastIdx], text };
        }
        messagesRef.current = updated;
        return updated;
      });
    };

    appendBotMessage('');
    setStreaming(true);

    try {
      let fullText = '';
      await invokeLLM({
        action: 'chatbot',
        stream: true,
        payload: {
          userMsg,
          impersonate_role: currentRole,
          history: historyWithoutCurrent,
          conversationSummary: summary || undefined,
        },
        onDelta: (_chunk, accumulated) => {
          fullText = accumulated;
          updateLastBotMessage(stripLlmThinking(accumulated));
        },
      });
      const finalText = stripLlmThinking(fullText);
      updateLastBotMessage(finalText || EMPTY_BOT_FALLBACK);
    } catch (error) {
      console.error('LLM Error:', error);
      updateLastBotMessage('抱歉，查詢時發生錯誤，請稍後再試。');
    } finally {
      setStreaming(false);
      setLoading(false);

      await Promise.resolve();
      const latest = messagesRef.current;
      if (latest && latest.length > MAX_CHAT_MESSAGES + 1) {
        const { messages: trimmed, summary: s } = await trimWithSummary(latest);
        messagesRef.current = trimmed;
        setMessages(trimmed);
        if (s) setConversationSummary(s);
      }
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 w-12 h-12 sm:w-14 sm:h-14 bg-primary text-primary-foreground rounded-full shadow-lg flex items-center justify-center hover:scale-110 transition-transform z-50"
      >
        {open ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
      </button>

      {open && (
        <div className="fixed inset-x-3 bottom-20 sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-96 h-[min(520px,calc(100vh-6rem))] bg-card border rounded-2xl shadow-2xl flex flex-col z-50 overflow-hidden">
          <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5" />
              <div>
                <p className="font-semibold text-sm">SEN 智能查詢助理</p>
                <p className="text-xs opacity-80">角色：{roleLabel}</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="opacity-70 hover:opacity-100">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {(messages || []).map((msg, i) => {
              const isLast = i === (messages?.length ?? 0) - 1;
              const isStreamingBot = streaming && isLast && msg.role === 'bot';
              const showPlaceholder = isStreamingBot && !msg.text?.trim();

              return (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'bot' && (
                    <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mr-1.5 mt-0.5">
                      <Bot className="w-3.5 h-3.5 text-primary" />
                    </div>
                  )}
                  <div className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground rounded-br-sm whitespace-pre-wrap'
                      : 'bg-muted text-foreground rounded-bl-sm'
                  }`}>
                    {msg.role === 'bot' ? (
                      showPlaceholder ? (
                        <span className="text-muted-foreground">正在回覆...</span>
                      ) : (
                        <BotMessageContent
                          text={msg.text || EMPTY_BOT_FALLBACK}
                          showCursor={isStreamingBot}
                        />
                      )
                    ) : msg.text}
                  </div>
                </div>
              );
            })}
            {loading && !streaming && (
              <div className="flex justify-start">
                <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mr-1.5">
                  <Bot className="w-3.5 h-3.5 text-primary" />
                </div>
                <div className="bg-muted px-3 py-2 rounded-2xl rounded-bl-sm flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">正在查詢...</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="px-3 pb-1.5 flex gap-1 flex-wrap">
            {suggestions.slice(0, 3).map(s => (
              <button key={s} onClick={() => setInput(s)} className="text-[11px] bg-primary/10 text-primary px-2 py-1 rounded-full hover:bg-primary/20 transition-colors">
                {s}
              </button>
            ))}
          </div>

          <div className="p-3 border-t flex gap-2">
            <Input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && send()}
              placeholder="輸入查詢... (最多 100 字)"
              className="text-sm"
              maxLength={100}
            />
            <Button size="icon" onClick={send} disabled={loading || streaming || !input.trim()}>
              <Send className="w-4 h-4" />
            </Button>
          </div>
          <div className="px-3 pb-2 text-center">
            <span className="text-[10px] text-muted-foreground">
              保留最近 {MAX_CHAT_MESSAGES} 則對話；更早內容會自動摘要。輸入上限 100 字。
            </span>
          </div>
        </div>
      )}
    </>
  );
}
