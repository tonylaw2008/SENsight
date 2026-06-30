import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Send, Loader2, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { invokeLLM } from '@/api/integrations';
import {
  fetchStudentChatHistory,
  checkStudentChatApiReady,
  DEFAULT_STUDENT_CHAT_DISCLAIMER,
  stripStudentChatDisclaimer,
} from '@/api/studentChat';
import useDemoUser from '@/lib/demoUser';
import { stripLlmThinking } from '@/lib/stripLlmThinking';
import RichMarkdown from '@/components/ui/RichMarkdown';

const MAX_CHAT_MESSAGES = 10;
const EMPTY_BOT_FALLBACK = '抱歉，未能產生回覆，請重新提問。';

const STUDENT_SUGGESTIONS = [
  '這位學生的整體進度如何？',
  '最近有哪些里程碑或評分紀錄？',
  '目前的訓練目標狀態是什麼？',
];

function BotMessageContent({ text, showCursor }) {
  const usePlainLayout = text.includes('【學生】') || text.includes('【重點】');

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
    .filter((m) => m.role !== 'greeting' && m.text?.trim())
    .map((m) => ({ role: m.role, text: m.text.trim() }));
}

function buildGreeting(student) {
  const code = student?.student_code || student?.student_id || '—';
  const name = student?.name_zh || '學生';
  return `你好！我是「${name}」的專屬查詢助理（${code}）。\n\n我可根據系統紀錄回答：訓練目標與評分（PT/OT/ST/遊戲治療/情緒治療/行為治療/學科）、醫療與安全、社工、學業行為、交通、里程碑與成長軌跡等。請直接輸入問題，或點選下方建議。`;
}

export default function StudentChatPanel({ open, onOpenChange, student }) {
  const [messages, setMessages] = useState(null);
  const [conversationSummary, setConversationSummary] = useState('');
  const [disclaimer, setDisclaimer] = useState(DEFAULT_STUDENT_CHAT_DISCLAIMER);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [panelNotice, setPanelNotice] = useState('');
  const endRef = useRef(null);
  const messagesRef = useRef(null);
  const summaryRef = useRef('');
  const { currentRole, userName } = useDemoUser();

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
    const nonGreeting = list?.filter((m) => m.role !== 'greeting') || [];
    if (!list || nonGreeting.length <= MAX_CHAT_MESSAGES) {
      return { messages: list, summary: summaryRef.current };
    }
    const greeting = list.find((m) => m.role === 'greeting');
    const rest = list.filter((m) => m.role !== 'greeting');
    const dropped = rest.slice(0, rest.length - MAX_CHAT_MESSAGES);
    const kept = rest.slice(-MAX_CHAT_MESSAGES);
    const newSummary = await summarizeDropped(dropped, summaryRef.current);
    summaryRef.current = newSummary;
    setConversationSummary(newSummary);
    return {
      messages: greeting ? [greeting, ...kept] : kept,
      summary: newSummary,
    };
  }, [summarizeDropped]);

  useEffect(() => {
    if (!open || !student?.id) return;

    let cancelled = false;
    const load = async () => {
      setHistoryLoading(true);
      setPanelNotice('');
      try {
        const [data, apiStatus] = await Promise.all([
          fetchStudentChatHistory(student.id),
          checkStudentChatApiReady(),
        ]);
        if (cancelled) return;

        const notices = [];
        if (!apiStatus.ready) {
          if (apiStatus.reason === 'api_outdated') {
            notices.push('後端 API 版本較舊，請重新執行 `npm run dev` 後再使用 Chatbot 問答與儲存對話。');
          } else {
            notices.push('後端 API 未連線，請執行 `npm run dev` 或 `npm run dev:api`。');
          }
        }
        if (data.setupRequired) {
          notices.push('對話儲存尚未啟用：請在 Supabase 執行 migration `20260610100000_student_chat.sql`。');
        }
        setPanelNotice(notices.join(' '));

        setDisclaimer(data.disclaimer || DEFAULT_STUDENT_CHAT_DISCLAIMER);
        const summary = data.conversation_summary || '';
        setConversationSummary(summary);
        summaryRef.current = summary;

        const stored = (data.messages || []).map((m) => ({
          role: m.role,
          text: m.role === 'bot'
            ? stripStudentChatDisclaimer(m.text, data.disclaimer || DEFAULT_STUDENT_CHAT_DISCLAIMER)
            : m.text,
        }));

        if (stored.length > 0) {
          setMessages([{ role: 'greeting', text: buildGreeting(student) }, ...stored]);
        } else {
          setMessages([{ role: 'greeting', text: buildGreeting(student) }]);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load student chat:', err);
          setPanelNotice('無法載入歷史對話，您仍可嘗試提問。');
          setMessages([{ role: 'greeting', text: buildGreeting(student) }]);
        }
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    };

    load();
    return () => { cancelled = true; };
  }, [open, student?.id, student?.name_zh, student?.student_code, student?.student_id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const send = async () => {
    if (!input.trim() || loading || streaming || !student?.id) return;
    const userMsg = input.trim();
    setInput('');
    setLoading(true);

    const prev = messagesRef.current || [{ role: 'greeting', text: buildGreeting(student) }];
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
        messagesRef.current = next;
        return next;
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
        action: 'student_chatbot',
        stream: true,
        payload: {
          student_id: student.id,
          userMsg,
          impersonate_role: currentRole,
          history: historyWithoutCurrent,
          conversationSummary: summary || undefined,
        },
        onDelta: (_chunk, accumulated) => {
          fullText = accumulated;
          updateLastBotMessage(stripStudentChatDisclaimer(stripLlmThinking(accumulated), disclaimer));
        },
      });
      const finalText = stripStudentChatDisclaimer(
        stripLlmThinking(fullText),
        disclaimer,
      );
      updateLastBotMessage(finalText || EMPTY_BOT_FALLBACK);
    } catch (error) {
      console.error('Student chat LLM error:', error);
      updateLastBotMessage(`抱歉，查詢時發生錯誤：${error.message || '請稍後再試。'}`);
    } finally {
      setStreaming(false);
      setLoading(false);

      await Promise.resolve();
      const latest = messagesRef.current;
      const nonGreetingCount = latest?.filter((m) => m.role !== 'greeting').length || 0;
      if (latest && nonGreetingCount > MAX_CHAT_MESSAGES) {
        const { messages: trimmed, summary: s } = await trimWithSummary(latest);
        messagesRef.current = trimmed;
        setMessages(trimmed);
        if (s) setConversationSummary(s);
      }
    }
  };

  const code = student?.student_code || student?.student_id || '—';

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md flex flex-col p-0 gap-0">
        <SheetHeader className="px-4 py-3 border-b bg-primary text-primary-foreground space-y-2">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-primary-foreground text-base flex items-center gap-2">
              <Bot className="w-5 h-5" />
              當前學生 Chatbot
            </SheetTitle>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="opacity-80 hover:opacity-100 rounded p-1"
              aria-label="關閉"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {student && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs opacity-95 font-normal">
              <span>學生編號 {code}</span>
              <span>國籍 {student.nationality || '—'}</span>
              <span>就學狀態 {student.status || '—'}</span>
              <span>性別 {student.gender || '—'}</span>
              <span className="col-span-2">班別 {student.class_name ? `${student.class_name}班` : '—'}</span>
            </div>
          )}
          <p className="text-[10px] opacity-75 font-normal">查詢者：{userName}</p>
        </SheetHeader>

        {panelNotice && (
          <div className="mx-3 mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 leading-relaxed">
            {panelNotice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
          {historyLoading && (
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground py-8">
              <Loader2 className="w-4 h-4 animate-spin" />
              載入對話紀錄…
            </div>
          )}
          {!historyLoading && (messages || []).map((msg, i) => {
            if (msg.role === 'greeting') {
              return (
                <div key={i} className="flex justify-start">
                  <div className="w-6 h-6 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mr-1.5 mt-0.5">
                    <Bot className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div className="max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed bg-muted text-foreground rounded-bl-sm whitespace-pre-wrap">
                    {msg.text}
                  </div>
                </div>
              );
            }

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

        <div className="px-3 pb-1.5 flex gap-1 flex-wrap border-t pt-2">
          {STUDENT_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setInput(s)}
              className="text-[11px] bg-primary/10 text-primary px-2 py-1 rounded-full hover:bg-primary/20 transition-colors text-left"
            >
              {s}
            </button>
          ))}
        </div>

        <div className="p-3 border-t flex gap-2 items-end">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="輸入問題… (最多 100 字)"
            className="text-sm min-h-[4.5rem] resize-none leading-relaxed"
            rows={2}
            maxLength={100}
            disabled={historyLoading}
          />
          <Button
            size="icon"
            onClick={send}
            disabled={loading || streaming || historyLoading || !input.trim()}
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <div className="px-3 pb-3 text-center">
          <span className="text-[10px] text-muted-foreground leading-snug block">
            {disclaimer}
          </span>
        </div>
      </SheetContent>
    </Sheet>
  );
}
