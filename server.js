import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import {
  buildChatbotPrompt,
  buildStudentChatbotPrompt,
  buildTimelineSummaryPrompt,
  buildDeterministicListResult,
  buildListAdvicePrompt,
  buildConversationContextBlock,
  buildChatHistorySummarizePrompt,
  shouldUseDeterministicList,
  CHATBOT_SYSTEM_MESSAGE,
  TIMELINE_SYSTEM_MESSAGE,
  STUDENT_CHATBOT_SYSTEM_MESSAGE,
} from './lib/aiResponseStandard.js';
import {
  buildValidate5w1hPrompt,
  validateW5h1hFields,
  VALIDATE_5W1H_JSON_SCHEMA,
  isAiFormValidateEnabled,
} from './lib/fiveWOneH.js';
import {
  parseSheetRows,
  processTrainingLibraryImport,
  recordToDbPayload,
} from './lib/trainingLibraryImport.js';
import { canEditTrainingLibraryType } from './lib/trainingLibraryRoles.js';
import { translateTrainingFields, applyTranslation } from './lib/trainingLibraryTranslate.js';
import { validateFilterQuery, applyStudentFilter, studentToExportRow } from './lib/queryBuilder.js';
import XLSX from 'xlsx';

const CHAT_USER_MSG_MAX = 100;
const CHAT_HISTORY_MAX = 10;
const ROLES_CAN_IMPERSONATE = ['admin', 'principal', 'vice_principal', 'assistant_principal', 'demo_admin'];
const VALID_IMPERSONATE_ROLES = new Set([
  'principal', 'vice_principal', 'assistant_principal', 'admin',
  'subject_head', 'class_teacher', 'subject_teacher',
  'pt', 'ot', 'st', 'social_worker', 'ta', 'janitor',
]);
import { logAiApi, callChatCompletions, logStreamEnd } from './lib/llmApiLog.js';
import { logPiiAudit } from './lib/piiAuditLog.js';
import {
  buildAliasMaps,
  buildRedactedServerContext,
  buildRedactedListResult,
  extractLocalNames,
  extractLocalNamesFromHistory,
  isDefinitionQuery,
  redactText,
  rehydrateForClient,
  attachAiAliases,
  resolveStaffAiAlias,
  maskPhonesInText,
} from './lib/piiRedaction.js';
import {
  fetchStudentChatData,
  buildStudentChatContextText,
  STUDENT_CHAT_DISCLAIMER,
  stripStudentChatDisclaimer,
} from './lib/studentChatContext.js';
import { normalizeRoleAccess, formatAccessDesc } from './lib/studentAccess.js';

function setRehydrateScope(relevantStudents, tenantStudents, piiMaps, staffEntry, { allowTenantFallback = true } = {}) {
  const scope = relevantStudents?.length
    ? relevantStudents
    : allowTenantFallback
      ? tenantStudents
      : [];
  return {
    rehydrateStudents: attachAiAliases(scope, piiMaps),
    scopedPiiMaps: buildAliasMaps({ students: scope, staff: staffEntry ? [staffEntry] : [] }),
  };
}

dotenv.config({ override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Role defaults in case DB is missing
const DEFAULT_ROLE_ACCESS = {
  basic: [0,0], medical: [0,0], pt: [0,0], ot: [0,0], st: [0,0],
  play_therapy: [0,0], emotion_therapy: [0,0], behavior_therapy: [0,0], subjects: [0,0],
  social: [0,0], academic: [0,0], transport: [0,0], behavior: [0,0],
  learning: [0,0]
};

const ACCESS_LABELS = {
  basic: '個人基本資料',
  medical: '醫療記錄',
  pt: 'PT 物理治療',
  ot: 'OT 職業治療',
  st: 'ST 言語治療',
  play_therapy: '遊戲治療',
  emotion_therapy: '情緒治療',
  behavior_therapy: '行為治療',
  subjects: '學科',
  social: '社工',
  academic: '學業行為',
  transport: '交通安全',
  behavior: '行為紀錄',
  learning: '里程碑與成長軌跡',
  game_therapy: '遊戲治療',
};

function getAge(dateString) {
  if (!dateString) return null;
  const today = new Date();
  const birthDate = new Date(dateString);
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

async function fetchTenantStudents(adminClient, authUserId) {
  const { data: tenantData } = await adminClient
    .from('users')
    .select('demo_tenant_id')
    .eq('auth_user_id', authUserId)
    .single();
  const tenantId = tenantData?.demo_tenant_id;
  let query = adminClient.from('students').select('*').neq('status', '已封存');
  if (tenantId) query = query.eq('demo_tenant_id', tenantId);
  else query = query.is('demo_tenant_id', null);
  const { data } = await query;
  return data || [];
}

async function assertStudentInTenant(adminClient, authUserId, studentId) {
  const students = await fetchTenantStudents(adminClient, authUserId);
  const student = students.find((s) => s.id === studentId);
  if (!student) {
    const err = new Error('找不到該學生或無權限查看。');
    err.status = 404;
    throw err;
  }
  return student;
}

async function getRoleAccessMap(adminClient, effectiveRole) {
  const { data: permRow } = await adminClient
    .from('role_permissions')
    .select('permissions')
    .eq('role', effectiveRole)
    .single();
  const accessMap = permRow?.permissions || DEFAULT_ROLE_ACCESS;
  return normalizeRoleAccess(accessMap);
}

async function getOrCreateStudentConversation(adminClient, { studentId, authUserId }) {
  const { data: existing } = await adminClient
    .from('student_chat_conversations')
    .select('*')
    .eq('student_id', studentId)
    .eq('auth_user_id', authUserId)
    .maybeSingle();
  if (existing) return existing;

  const { data: created, error } = await adminClient
    .from('student_chat_conversations')
    .insert({ student_id: studentId, auth_user_id: authUserId })
    .select('*')
    .single();
  if (error) throw error;
  return created;
}

async function appendStudentChatMessages(adminClient, { conversationId, userText, assistantText }) {
  const rows = [];
  if (userText?.trim()) {
    rows.push({ conversation_id: conversationId, role: 'user', content: userText.trim() });
  }
  if (assistantText?.trim()) {
    rows.push({ conversation_id: conversationId, role: 'assistant', content: assistantText.trim() });
  }
  if (!rows.length) return;
  const { error } = await adminClient.from('student_chat_messages').insert(rows);
  if (error) throw error;
  await adminClient
    .from('student_chat_conversations')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', conversationId);
}

async function updateConversationSummary(adminClient, conversationId, summary) {
  if (!summary?.trim()) return;
  await adminClient
    .from('student_chat_conversations')
    .update({
      conversation_summary: summary.trim().slice(0, 3000),
      updated_at: new Date().toISOString(),
    })
    .eq('id', conversationId);
}

async function authenticateRequest(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return { error: { status: 401, message: 'Unauthorized: Missing token' } };
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    return { error: { status: 500, message: 'Server configuration error' } };
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user: caller } } = await userClient.auth.getUser();
  if (!caller) {
    return { error: { status: 401, message: 'Unauthorized: Invalid token' } };
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceKey);
  const { data: userProfile } = await adminClient
    .from('users')
    .select('role, full_name, can_use_ai')
    .eq('auth_user_id', caller.id)
    .single();

  if (userProfile?.can_use_ai === false) {
    return { error: { status: 403, message: '您目前沒有使用 AI 功能的權限。' } };
  }

  return {
    caller,
    adminClient,
    userProfile,
    actualRole: userProfile?.role || 'authenticated',
    actualName: userProfile?.full_name || caller.email,
  };
}

/** Staff auth for non-AI routes (e.g. bulk import). */
async function authenticateStaffRequest(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return { error: { status: 401, message: 'Unauthorized: Missing token' } };
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    return { error: { status: 500, message: 'Server configuration error' } };
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user: caller } } = await userClient.auth.getUser();
  if (!caller) {
    return { error: { status: 401, message: 'Unauthorized: Invalid token' } };
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceKey);
  const { data: userProfile } = await adminClient
    .from('users')
    .select('role, full_name')
    .eq('auth_user_id', caller.id)
    .single();

  return {
    caller,
    adminClient,
    userProfile,
    actualRole: userProfile?.role || 'authenticated',
  };
}

function resolveEffectiveRole(actualRole, impersonateRole) {
  if (
    impersonateRole
    && ROLES_CAN_IMPERSONATE.includes(actualRole)
    && VALID_IMPERSONATE_ROLES.has(impersonateRole)
  ) {
    return impersonateRole;
  }
  return actualRole;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeItemKeyToUuid(itemKey, itemKeyMap) {
  const raw = String(itemKey || '').trim();
  if (!raw) return randomUUID();
  if (UUID_RE.test(raw)) return raw;
  if (!itemKeyMap.has(raw)) itemKeyMap.set(raw, randomUUID());
  return itemKeyMap.get(raw);
}

async function makeTrainingTranslateFn({ baseUrl, apiKey, model, meta }) {
  return async (record) => {
    let next = { ...record };
    const { needsZh, needsEn } = record._meta || {};

    if (needsEn && (next.title || next.stage)) {
      const translated = await translateTrainingFields({
        sourceLang: 'zh-HK',
        targetLang: 'en-US',
        fields: next,
        baseUrl,
        apiKey,
        model,
        meta,
      });
      next = applyTranslation(next, 'en-US', translated);
    }
    if (needsZh && (next.title_en || next.stage_en)) {
      const translated = await translateTrainingFields({
        sourceLang: 'en-US',
        targetLang: 'zh-HK',
        fields: next,
        baseUrl,
        apiKey,
        model,
        meta,
      });
      next = applyTranslation(next, 'zh-HK', translated);
    }
    return next;
  };
}

/** Remove model thinking blocks and English analysis preambles before the real answer. */
function stripLlmThinking(text) {
  if (!text) return '';
  let s = String(text);
  s = s.replace(/<think[\s\S]*?<\/think>/gi, '');
  s = s.replace(/<think>[\s\S]*?<\/think>/gi, '');
  s = s.replace(/<think>[\s\S]*?<\/redacted_thinking>/gi, '');
  const cjkStart = s.search(/[\u4e00-\u9fff]/);
  if (cjkStart > 0) {
    const prefix = s.slice(0, cjkStart);
    if (/\*\s+\*\*Analyze|Apply Rules|Drafting Response|Determine Required/i.test(prefix)) {
      s = s.slice(cjkStart);
    }
  }
  s = s.replace(/^根據您的查詢[，,]\s*/u, '');
  s = s.replace(/^作為[^，。\n]{0,20}助理[，,]\s*/u, '');
  return s.trim();
}

function buildChatCompletionBody({ model, messages, max_tokens, temperature, stream, response_json_schema }) {
  const body = {
    model,
    messages,
    max_tokens: max_tokens ?? 3000,
    temperature: temperature ?? 0.3,
    stream: Boolean(stream),
    reasoning_effort: 'none',
  };
  if (response_json_schema) {
    body.response_format = {
      type: 'json_schema',
      json_schema: {
        name: 'structured_response',
        schema: response_json_schema,
        strict: true,
      },
    };
  }
  return body;
}

async function pipeUpstreamSseToClient(res, upstreamResponse, { maps, students, auditMeta } = {}) {
  const reader = upstreamResponse.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let charCount = 0;
  let rawAcc = '';
  let sentLen = 0;

  const emitRehydrated = (full) => {
    if (full.length < sentLen) {
      charCount += full.length;
      res.write(`data: ${JSON.stringify({ replace: full })}\n\n`);
      sentLen = full.length;
      return;
    }
    const delta = full.slice(sentLen);
    sentLen = full.length;
    if (!delta) return;
    charCount += delta.length;
    res.write(`data: ${JSON.stringify({ delta })}\n\n`);
  };

  const emitChunk = (chunk) => {
    if (!chunk) return;
    if (maps?.tokenToReal?.size || students?.length) {
      rawAcc += chunk;
      emitRehydrated(rehydrateForClient(rawAcc, maps, students));
    } else {
      charCount += chunk.length;
      res.write(`data: ${JSON.stringify({ delta: chunk })}\n\n`);
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        const delta = parsed.choices?.[0]?.delta;
        const chunk = delta?.content;
        if (chunk) emitChunk(chunk);
      } catch {
        // ignore malformed SSE chunks
      }
    }
  }

  if (maps?.tokenToReal?.size || students?.length) {
    const finalText = rehydrateForClient(rawAcc, maps, students);
    if (finalText.length !== sentLen) {
      emitRehydrated(finalText);
    }
  }

  if (auditMeta && rawAcc) {
    logPiiAudit('inbound', {
      ...auditMeta,
      rawFromLlm: rawAcc,
      deliveredToClient: rehydrateForClient(rawAcc, maps, students),
    });
  }

  const deliveredToClient = maps?.tokenToReal?.size || students?.length
    ? rehydrateForClient(rawAcc, maps, students)
    : rawAcc;

  return { charCount, rawFromLlm: rawAcc, deliveredToClient };
}

function beginSseResponse(res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
}

async function streamChatCompletionToClient(res, { baseUrl, apiKey, requestBody, label, meta, maps, students, auditMeta }) {
  beginSseResponse(res);
  const streamStarted = Date.now();

  const result = await callChatCompletions({
    baseUrl,
    apiKey,
    requestBody: { ...requestBody, stream: true },
    label,
    meta,
  });

  if (!result.ok) {
    res.write(`data: ${JSON.stringify({ error: result.errorText })}\n\n`);
    res.end();
    return;
  }

  const { charCount, deliveredToClient } = await pipeUpstreamSseToClient(res, result.response, { maps, students, auditMeta });
  logStreamEnd({
    label,
    meta,
    durationMs: Date.now() - streamStarted,
    charCount,
  });
  res.write('data: [DONE]\n\n');
  res.end();
  return { charCount, deliveredToClient };
}

async function streamListThenAdvice(res, { baseUrl, apiKey, prefix, requestBody, label, meta, maps, students, auditMeta }) {
  beginSseResponse(res);
  res.write(`data: ${JSON.stringify({ delta: prefix })}\n\n`);
  const streamStarted = Date.now();

  const result = await callChatCompletions({
    baseUrl,
    apiKey,
    requestBody: { ...requestBody, stream: true },
    label: label || 'chatbot_list_advice',
    meta,
  });

  if (!result.ok) {
    res.write(`data: ${JSON.stringify({ error: result.errorText || '無法產生前線注意' })}\n\n`);
    res.write('data: [DONE]\n\n');
    res.end();
    return;
  }

  const charCount = await pipeUpstreamSseToClient(res, result.response, { maps, students, auditMeta });
  logStreamEnd({
    label: label || 'chatbot_list_advice',
    meta,
    durationMs: Date.now() - streamStarted,
    charCount: prefix.length + charCount,
  });
  res.write('data: [DONE]\n\n');
  res.end();
}

function normalizeAdviceSection(advice, maps, students) {
  let text = stripLlmThinking(advice || '').trim();
  if (maps || students?.length) text = rehydrateForClient(text, maps, students);
  if (!text || text.includes('【結果】')) return '';
  if (!text.startsWith('【')) {
    text = `【前線注意】${text}`;
  }
  return `\n\n${text}`;
}

function sanitizeChatHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((m) => m && (m.role === 'user' || m.role === 'bot' || m.role === 'assistant') && String(m.text || m.content || '').trim())
    .map((m) => ({
      role: m.role === 'assistant' ? 'bot' : m.role,
      text: String(m.text || m.content).trim().slice(0, 2000),
    }))
    .slice(-CHAT_HISTORY_MAX);
}

async function summarizeChatHistory({ messages, priorSummary, baseUrl, apiKey, model, meta, maps }) {
  if (!messages?.length) return priorSummary || '';
  const redactedMessages = maps
    ? messages.map((m) => ({ ...m, text: redactText(m.text, maps) }))
    : messages;
  const redactedPrior = maps ? redactText(priorSummary, maps) : priorSummary;
  const summarizeBody = buildChatCompletionBody({
    model,
    temperature: 0.2,
    max_tokens: 220,
    stream: false,
    messages: [
      { role: 'system', content: '你是對話摘要助手。只輸出繁體中文摘要正文。' },
      { role: 'user', content: buildChatHistorySummarizePrompt(redactedMessages, redactedPrior) },
    ],
  });
  const result = await callChatCompletions({
    baseUrl,
    apiKey,
    requestBody: summarizeBody,
    label: 'chat_summarize',
    meta,
  });
  if (!result.ok) {
    console.error('[LLM] chat_summarize failed:', result.errorText);
    return priorSummary || '';
  }
  return stripLlmThinking(result.data?.choices?.[0]?.message?.content ?? '') || priorSummary || '';
}

async function resolveConversationContext({ history, conversationSummary, baseUrl, apiKey, model, meta, maps }) {
  let recent = sanitizeChatHistory(history);
  let summary = String(conversationSummary || '').slice(0, 3000);
  if (maps) {
    summary = redactText(summary, maps);
    recent = recent.map((m) => ({ ...m, text: redactText(m.text, maps) }));
  }

  if (recent.length > CHAT_HISTORY_MAX) {
    const excess = recent.slice(0, recent.length - CHAT_HISTORY_MAX);
    recent = recent.slice(-CHAT_HISTORY_MAX);
    summary = await summarizeChatHistory({
      messages: excess,
      priorSummary: summary,
      baseUrl,
      apiKey,
      model,
      meta,
      maps,
    });
  }

  return {
    conversationContext: buildConversationContextBlock({ conversationSummary: summary, history: recent }),
    conversationSummary: summary,
    history: recent,
  };
}

// Helper to handle LLM requests
app.get('/api/student-chat/:studentId', async (req, res) => {
  try {
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return res.status(auth.error.status).json({ error: auth.error.message });
    }

    const { caller, adminClient } = auth;
    const studentId = String(req.params.studentId || '').trim();
    if (!studentId) {
      return res.status(400).json({ error: '缺少學生 ID。' });
    }

    await assertStudentInTenant(adminClient, caller.id, studentId);

    const { data: conversation } = await adminClient
      .from('student_chat_conversations')
      .select('id, conversation_summary, updated_at')
      .eq('student_id', studentId)
      .eq('auth_user_id', caller.id)
      .maybeSingle();

    if (!conversation) {
      return res.json({
        conversation_id: null,
        conversation_summary: '',
        messages: [],
        disclaimer: STUDENT_CHAT_DISCLAIMER,
      });
    }

    const { data: messages } = await adminClient
      .from('student_chat_messages')
      .select('id, role, content, created_at')
      .eq('conversation_id', conversation.id)
      .order('created_at', { ascending: true })
      .limit(100);

    return res.json({
      conversation_id: conversation.id,
      conversation_summary: conversation.conversation_summary || '',
      messages: (messages || []).map((m) => ({
        id: m.id,
        role: m.role === 'assistant' ? 'bot' : 'user',
        text: m.content,
        created_at: m.created_at,
      })),
      disclaimer: STUDENT_CHAT_DISCLAIMER,
    });
  } catch (error) {
    console.error('GET student-chat error:', error);
    const status = error.status || 500;
    res.status(status).json({ error: error.message || '載入對話失敗' });
  }
});

app.post('/api/llm', async (req, res) => {
  try {
    // 1. Security Check: Authenticate User via Supabase JWT
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ error: 'Unauthorized: Missing token' });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return res.status(500).json({ error: 'Server configuration error' });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    
    const { data: { user: caller } } = await userClient.auth.getUser();
    if (!caller) {
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }

    // 2. Security Check: Fetch REAL user role from DB to prevent role spoofing
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseServiceKey) {
      return res.status(500).json({ error: 'Server configuration error' });
    }
    
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: userProfile } = await adminClient
      .from('users')
      .select('role, full_name, can_use_ai')
      .eq('auth_user_id', caller.id)
      .single();

    if (userProfile && userProfile.can_use_ai === false) {
      return res.status(403).json({ error: '您目前沒有使用 AI 功能的權限。' });
    }

    const actualRole = userProfile?.role || 'authenticated';
    const actualName = userProfile?.full_name || caller.email;

    const { prompt: reqPrompt, action, payload, response_json_schema: reqJsonSchema, stream: wantStream } = req.body;
    let response_json_schema = reqJsonSchema;

    // Allow admins and demo_admin to impersonate roles for testing/demo purposes
    let effectiveRole = actualRole;
    if (
      payload?.impersonate_role &&
      ROLES_CAN_IMPERSONATE.includes(actualRole) &&
      VALID_IMPERSONATE_ROLES.has(payload.impersonate_role)
    ) {
      effectiveRole = payload.impersonate_role;
    }

    logAiApi('client_request', {
      action: action || 'prompt',
      stream: Boolean(wantStream),
      userId: caller.id,
      actualRole,
      effectiveRole,
      userMsgLength: payload?.userMsg ? String(payload.userMsg).length : 0,
    });

    let piiMaps = null;
    let scopedPiiMaps = null;
    let rehydrateStudents = [];

    // 3. Security Check: Limit Payload Length
    const payloadString = JSON.stringify(payload || {});
    const promptString = reqPrompt || '';
    if (payloadString.length > 8000 || promptString.length > 8000) {
      return res.status(400).json({ error: 'Payload too large. Request blocked for security.' });
    }
    
    let prompt = reqPrompt;
    let listQueryMode = null;
    let studentChatPersist = null;

    // 4. Construct Prompts Server-Side using Verified Data
    const apiKey = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_MODEL || 'openai/gpt-4.1-mini';
    let baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
    
    // Safeguard in case the user includes /chat/completions in the base URL
    if (baseUrl.endsWith('/chat/completions')) {
      baseUrl = baseUrl.replace(/\/chat\/completions$/, '');
    }

    console.log(`[LLM] Using API Endpoint: ${baseUrl}/chat/completions`);

    if (!apiKey) {
      return res.status(500).json({ error: 'OPENAI_API_KEY is not configured.' });
    }

    if (action === 'chat_summarize' && payload) {
      const messages = sanitizeChatHistory(payload.messages);
      const priorSummary = String(payload.priorSummary || '').slice(0, 3000);
      const tenantStudents = await fetchTenantStudents(adminClient, caller.id);
      piiMaps = buildAliasMaps({
        students: tenantStudents,
        staff: [{ id: caller.id, full_name: actualName, email: caller.email }],
      });
      rehydrateStudents = attachAiAliases(tenantStudents, piiMaps);
      logPiiAudit('outbound', {
        action: 'chat_summarize',
        messagesOriginal: messages.map((m) => m.text).join(' | '),
        messagesRedacted: messages.map((m) => redactText(m.text, piiMaps)).join(' | '),
      });
      const summary = await summarizeChatHistory({
        messages,
        priorSummary,
        baseUrl,
        apiKey,
        model,
        meta: { userId: caller.id, role: actualRole, action: 'chat_summarize' },
        maps: piiMaps,
      });
      const delivered = rehydrateForClient(summary, piiMaps, rehydrateStudents);
      logPiiAudit('inbound', { action: 'chat_summarize', rawFromLlm: summary, deliveredToClient: delivered });
      return res.json({ result: delivered });
    }

    if (action === 'chatbot' && payload) {
      const userMsg = String(payload.userMsg || '').trim();
      if (!userMsg) {
        return res.status(400).json({ error: '請輸入查詢內容。' });
      }
      if (userMsg.length > CHAT_USER_MSG_MAX) {
        return res.status(400).json({ error: `查詢內容不可超過 ${CHAT_USER_MSG_MAX} 字。` });
      }
      payload.userMsg = userMsg;

      const tenantStudents = await fetchTenantStudents(adminClient, caller.id);
      piiMaps = buildAliasMaps({
        students: tenantStudents,
        staff: [{ id: caller.id, full_name: actualName, email: caller.email }],
      });
      const staffAlias = piiMaps.realToToken.get(actualName) || resolveStaffAiAlias({ id: caller.id });
      const convoResolved = await resolveConversationContext({
        history: payload.history,
        conversationSummary: payload.conversationSummary,
        baseUrl,
        apiKey,
        model,
        meta: { userId: caller.id, role: effectiveRole, action: 'chatbot' },
        maps: piiMaps,
      });
      const { conversationContext } = convoResolved;

      const localNames = extractLocalNames(userMsg, tenantStudents);
      const contextNames = extractLocalNamesFromHistory(convoResolved.history, tenantStudents);
      const resolvedNames = localNames.length > 0 ? localNames : contextNames;
      const definitionQuery = isDefinitionQuery(userMsg);
      const redactedUserMsg = redactText(userMsg, piiMaps);
      rehydrateStudents = attachAiAliases(tenantStudents, piiMaps);

      logPiiAudit('outbound', {
        action: 'chatbot',
        userMsgOriginal: userMsg,
        userMsgRedacted: redactedUserMsg,
      });

      console.log('[LLM] Chatbot payload:', {
        userMsgLength: userMsg.length,
        historyLen: payload.history?.length,
        localNameCount: localNames.length,
        contextNameCount: contextNames.length,
        definitionQuery,
      });

      // Fetch user's permissions from DB
      const { data: permRow } = await adminClient.from('role_permissions').select('permissions').eq('role', effectiveRole).single();
      const accessMap = permRow?.permissions || DEFAULT_ROLE_ACCESS;
      
      // Convert DB permissions ([view, edit]) into true/false for viewing
      const access = Object.fromEntries(Object.entries(accessMap).map(([k, v]) => [k, v[0] === 1]));

      // 4.1 Use AI to analyze the query and extract search parameters
      const extractionPrompt = `SYSTEM CONTEXT:
You are an AI query router for a Hong Kong Special Educational Needs (SEN) school database. 
Your job is to extract search filters from the user's query into a structured JSON format.

AVAILABLE DATABASE SCHEMA (For your understanding of what data exists in the records):
- Basic: name_zh (String, 姓名), student_code (String, 學號), class_name (String, 班別), gender (String), age (Number), disability_types (Array)
- Medical: medical_conditions (String), medications (String), dietary_restrictions (String), dietary_alert (Boolean), drug_allergy (String), food_allergy (String), swallowing_disorder (Boolean), epilepsy (Boolean)
- Therapy: pt_goals, ot_goals, st_goals (Strings)
- Other: family_background, social_worker_notes, academic_level, behavior_notes, transport_mode (Strings), wheelchair (Boolean)

EXTRACTION RULES:
1. NAMES: Always return empty "names" array (resolved on server). Do not extract person names.
2. SPECIFIC CLASSES: Extract exact class names (e.g., "1A", "2B") into the "classes" array. DO NOT put symptoms here.
3. STRUCTURED FILTERS: If the user asks about specific conditions, extract them into the "filters" array. Each filter must have a "field", "operator", and "value".
   - "swallowing difficulty" / "吞嚥" -> {"field": "swallowing_disorder", "operator": "eq", "value": true}
   - "wheelchair" / "輪椅" -> {"field": "wheelchair", "operator": "eq", "value": true}
   - "epilepsy" / "癲癇" -> {"field": "epilepsy", "operator": "eq", "value": true}
   - "food allergy" / "食物過敏" -> {"field": "food_allergy", "operator": "not_empty", "value": true}
   - "drug allergy" / "藥物過敏" -> {"field": "drug_allergy", "operator": "not_empty", "value": true}
   - "autism" / "自閉症" -> {"field": "disability_types", "operator": "contains", "value": "自閉症"}
   - "older than 10" / "大於10歲" -> {"field": "age", "operator": "gt", "value": 10}
   - Other symptoms -> {"field": "general_keyword", "operator": "contains", "value": "..."}
4. NO BULK DATA: If the user asks for "all students", "全校", "全體學員", "everyone" without any specific condition, set needs_data to false.
5. GENERAL KNOWLEDGE: If the user asks for general advice (e.g., "How to handle autism?") without asking "who" or "which students", set needs_data to false.
6. DEFINITION/GLOSSARY: If the user asks what a term means (e.g. "指的是什麼", "是什麼意思", "定義"), set needs_data to false even if prior conversation mentioned a student.
7. STRICT EXTRACTION: ONLY extract filters, names, or classes that are EXPLICITLY mentioned in the user's query. DO NOT invent, guess, or hallucinate filters. DO NOT copy filters from the examples unless the user explicitly asks for them.
8. DIRECT OUTPUT: Output ONLY the JSON object. Do not include any thought process, reasoning, or markdown formatting outside the JSON.

OUTPUT FORMAT:
- needs_data (boolean): True if specific names, classes, or filters are provided to search the database.
- names (array of strings): Always [].
- classes (array of strings): Exact school class names mentioned.
- filters (array of objects): Structured filters for database querying.

EXAMPLES:
[
  {"Query": "hi", "Output": {"needs_data": false, "names": [], "classes": [], "filters": []}},
  {"Query": "告訴我學生甲的進度", "Output": {"needs_data": true, "names": [], "classes": [], "filters": []}},
  {"Query": "2A班的學生有誰有食物過敏？", "Output": {"needs_data": true, "names": [], "classes": ["2A"], "filters": [{"field": "food_allergy", "operator": "not_empty", "value": true}]}},
  {"Query": "Who has swallowing difficulty?", "Output": {"needs_data": true, "names": [], "classes": [], "filters": [{"field": "swallowing_disorder", "operator": "eq", "value": true}]}},
  {"Query": "如何教導有自閉症的學生？", "Output": {"needs_data": false, "names": [], "classes": [], "filters": []}},
  {"Query": "所有學生的資料", "Output": {"needs_data": false, "names": [], "classes": [], "filters": []}}
]

Now, process the following User Query and output ONLY the JSON object. Do NOT invent any names or classes that are not in the query.
${conversationContext ? `\n${conversationContext}(Use conversation context to resolve follow-up questions like "他/她/那個學生".)\n` : ''}
User Query: "${redactedUserMsg}"`;
      
      const extractBody = buildChatCompletionBody({
        model,
        temperature: 0.1,
        stream: false,
        messages: [
          { role: 'system', content: 'You are a data extraction router for a SEN school database. You only output JSON. Extract names, classes, and structured filters for searching.' },
          { role: 'user', content: extractionPrompt },
        ],
      });
      extractBody.response_format = {
          type: 'json_schema',
          json_schema: {
            name: 'search_criteria',
            schema: {
              type: "object",
              properties: {
                needs_data: { type: "boolean" },
                names: { type: "array", items: { type: "string" } },
                classes: { type: "array", items: { type: "string" } },
                filters: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      field: { type: "string" },
                      operator: { type: "string", enum: ["eq", "contains", "not_empty", "gt", "lt"] },
                      value: {
                        anyOf: [
                          { type: "string" },
                          { type: "boolean" },
                          { type: "number" }
                        ]
                      }
                    },
                    required: ["field", "operator", "value"],
                    additionalProperties: false
                  }
                }
              },
              required: ["needs_data", "names", "classes", "filters"],
              additionalProperties: false
            },
            strict: true
          }
        };

      let analysis = { needs_data: true, names: [], classes: [], filters: [] };
      const llmMeta = { userId: caller.id, role: effectiveRole, action: 'chatbot' };
      try {
        const extractResult = await callChatCompletions({
          baseUrl,
          apiKey,
          requestBody: extractBody,
          label: 'chatbot_extract_filters',
          meta: llmMeta,
        });
        if (extractResult.ok && extractResult.data) {
          let rawContent = extractResult.data.choices?.[0]?.message?.content || '';
          rawContent = stripLlmThinking(rawContent);
          analysis = JSON.parse(rawContent);
          if (!analysis.filters) analysis.filters = [];
          console.log('[LLM] Extracted Search Criteria:', JSON.stringify({
            needs_data: analysis.needs_data,
            classCount: analysis.classes?.length,
            filterCount: analysis.filters?.length,
          }));
        }
      } catch (e) {
        console.error('Failed to extract search criteria via AI:', e);
      }

      if (definitionQuery) {
        analysis.names = [];
        analysis.needs_data = false;
        analysis.filters = [];
      } else if (resolvedNames.length > 0) {
        analysis.names = resolvedNames;
        analysis.needs_data = true;
      } else {
        analysis.names = [];
      }

      // Security: Build context entirely on the backend to prevent unauthorized data access
      let relevantStudents = [];
      if (analysis.needs_data) {
        const allStudents = tenantStudents;

        const hasNames = analysis.names && analysis.names.length > 0;
        const hasClasses = analysis.classes && analysis.classes.length > 0;
        const f = analysis.filters || [];
        const hasFilters = f.length > 0;

        if (hasNames || hasClasses || hasFilters) {
          relevantStudents = (allStudents || []).filter(s => {
            // Calculate age for filtering if needed
            s.age = getAge(s.date_of_birth);

            // 1. Check Filters (AND logic across provided filters)
            let matchFilters = true;
            for (const filter of f) {
              const { field, operator, value } = filter;
              if (field === 'general_keyword') {
                const lowerK = String(value).toLowerCase();
                const keywordMatch = (
                  (s.medical_conditions && String(s.medical_conditions).toLowerCase().includes(lowerK)) ||
                  (s.dietary_restrictions && String(s.dietary_restrictions).toLowerCase().includes(lowerK)) ||
                  (s.behavior_notes && String(s.behavior_notes).toLowerCase().includes(lowerK)) ||
                  (s.pt_goals && String(s.pt_goals).toLowerCase().includes(lowerK)) ||
                  (s.ot_goals && String(s.ot_goals).toLowerCase().includes(lowerK)) ||
                  (s.st_goals && String(s.st_goals).toLowerCase().includes(lowerK)) ||
                  (s.social_worker_notes && String(s.social_worker_notes).toLowerCase().includes(lowerK))
                );
                matchFilters = matchFilters && keywordMatch;
              } else if (operator === 'eq') {
                if (field === 'epilepsy') {
                  matchFilters = matchFilters && s.epilepsy === true;
                } else if (field === 'swallowing_disorder') {
                  matchFilters = matchFilters && s.swallowing_disorder === true;
                } else if (field === 'wheelchair') {
                  matchFilters = matchFilters && s.wheelchair === true;
                } else if (typeof value === 'boolean') {
                  matchFilters = matchFilters && Boolean(s[field]) === value;
                } else {
                  matchFilters = matchFilters && (String(s[field]).toLowerCase() === String(value).toLowerCase());
                }
              } else if (operator === 'contains') {
                const lowerValue = String(value).toLowerCase();
                if (Array.isArray(s[field])) {
                  matchFilters = matchFilters && s[field].some(item => String(item).toLowerCase().includes(lowerValue));
                } else {
                  matchFilters = matchFilters && (s[field] && String(s[field]).toLowerCase().includes(lowerValue));
                }
              } else if (operator === 'not_empty') {
                if (value === true) {
                  matchFilters = matchFilters && (!!s[field] && String(s[field]).trim() !== '' && s[field] !== '無');
                } else {
                  matchFilters = matchFilters && (!s[field] || String(s[field]).trim() === '' || s[field] === '無');
                }
              } else if (operator === 'gt') {
                matchFilters = matchFilters && (s[field] > value);
              } else if (operator === 'lt') {
                matchFilters = matchFilters && (s[field] < value);
              }
            }

            // 2. Check Names OR Classes
            // A student is included if they match the explicit Name OR Class (if provided), AND they match ALL explicit Filters.
            const matchesNameOrClass = (!hasNames && !hasClasses) ||
                                       (hasNames && analysis.names.some((n) => {
                                         const q = String(n).trim();
                                         return (
                                           (s.name_zh && s.name_zh === q) ||
                                           (s.name_en && s.name_en.toLowerCase() === q.toLowerCase())
                                         );
                                       })) ||
                                       (hasClasses && analysis.classes.some(c => s.class_name && s.class_name.toLowerCase().includes(c.toLowerCase())));

            return matchesNameOrClass && matchFilters;
          });
          
          console.log(`[LLM] Found ${relevantStudents.length} matching students.`);
        } else {
          // Never pull ALL students to avoid context overflow and privacy issues
          relevantStudents = [];
          analysis.needs_data = false;
        }
      }

      const accessibleCategories = Object.entries(access).filter(([, v]) => v).map(([k]) => ACCESS_LABELS[k]).filter(Boolean);
      const accessDesc = accessibleCategories.join('、');
      relevantStudents = attachAiAliases(relevantStudents, piiMaps);
      const staffEntry = { id: caller.id, full_name: actualName, email: caller.email };
      const scopeStudents = definitionQuery
        ? []
        : relevantStudents.length > 0
          ? relevantStudents
          : resolvedNames.length === 1
            ? tenantStudents.filter((s) => resolvedNames.includes(s.name_zh))
            : [];
      ({ rehydrateStudents, scopedPiiMaps } = setRehydrateScope(
        scopeStudents,
        tenantStudents,
        piiMaps,
        staffEntry,
        { allowTenantFallback: !definitionQuery },
      ));
      const secureContext = buildRedactedServerContext(access, relevantStudents, piiMaps);

      logPiiAudit('scope', {
        action: 'chatbot',
        matchedStudents: relevantStudents.map((s) => `${s.name_zh}(${s.class_name})`).join(', '),
        rehydrateAliases: rehydrateStudents.map((s) => s._aiAlias).join(', '),
      });

      if (shouldUseDeterministicList(analysis)) {
        const listResult = buildDeterministicListResult(
          relevantStudents,
          access,
          analysis.filters || [],
        );

        logAiApi('deterministic_list', {
          studentCount: relevantStudents.length,
          userId: caller.id,
          role: effectiveRole,
          filterCount: (analysis.filters || []).length,
        });

        if (relevantStudents.length === 0) {
          if (wantStream) {
            beginSseResponse(res);
            res.write(`data: ${JSON.stringify({ delta: listResult })}\n\n`);
            res.write('data: [DONE]\n\n');
            res.end();
            return;
          }
          return res.json({ result: listResult });
        }

        listQueryMode = {
          listResult,
          redactedListForLlm: buildRedactedListResult(relevantStudents, access, analysis.filters || []),
          studentCount: relevantStudents.length,
          userMsg: redactedUserMsg,
          effectiveRole,
          conversationContext,
        };
        console.log(`[LLM] Deterministic list: ${relevantStudents.length} students`);
      } else {
        const studentContextBlock = analysis.needs_data
          ? `以下是該用戶有權限查閱的學生資料：\n${secureContext || '無符合條件的學生資料。'}`
          : '用戶此次查詢不需要具體學生資料。';

        prompt = buildChatbotPrompt({
          effectiveRole,
          actualName: staffAlias,
          accessDesc,
          studentContextBlock,
          userMsg: redactedUserMsg,
          conversationContext,
        });

        logPiiAudit('outbound', {
          action: 'chatbot',
          outboundPrompt: prompt,
        });
      }
    } else if (action === 'student_chatbot' && payload) {
      const studentId = String(payload.student_id || '').trim();
      const userMsg = String(payload.userMsg || '').trim();
      if (!studentId) {
        return res.status(400).json({ error: '缺少學生 ID。' });
      }
      if (!userMsg) {
        return res.status(400).json({ error: '請輸入查詢內容。' });
      }
      if (userMsg.length > CHAT_USER_MSG_MAX) {
        return res.status(400).json({ error: `查詢內容不可超過 ${CHAT_USER_MSG_MAX} 字。` });
      }

      const student = await assertStudentInTenant(adminClient, caller.id, studentId);
      const access = await getRoleAccessMap(adminClient, effectiveRole);
      const accessDesc = formatAccessDesc(access);

      piiMaps = buildAliasMaps({
        students: [student],
        staff: [{ id: caller.id, full_name: actualName, email: caller.email }],
      });
      rehydrateStudents = attachAiAliases([student], piiMaps);
      const staffAlias = piiMaps.realToToken.get(actualName) || resolveStaffAiAlias({ id: caller.id });

      const chatData = await fetchStudentChatData(adminClient, studentId);
      const { contextText, studentAlias } = buildStudentChatContextText({
        student,
        access,
        maps: piiMaps,
        ...chatData,
      });

      const convoResolved = await resolveConversationContext({
        history: payload.history,
        conversationSummary: payload.conversationSummary,
        baseUrl,
        apiKey,
        model,
        meta: { userId: caller.id, role: effectiveRole, action: 'student_chatbot' },
        maps: piiMaps,
      });
      const { conversationContext, conversationSummary: resolvedSummary } = convoResolved;

      const redactedUserMsg = redactText(userMsg, piiMaps);
      logPiiAudit('outbound', {
        action: 'student_chatbot',
        studentId,
        userMsgOriginal: userMsg,
        userMsgRedacted: redactedUserMsg,
      });

      prompt = buildStudentChatbotPrompt({
        effectiveRole,
        staffAlias,
        accessDesc,
        studentAlias,
        studentContextBlock: contextText,
        userMsg: redactedUserMsg,
        conversationContext,
      });

      try {
        const conversation = await getOrCreateStudentConversation(adminClient, {
          studentId,
          authUserId: caller.id,
        });
        await appendStudentChatMessages(adminClient, {
          conversationId: conversation.id,
          userText: userMsg,
        });
        await updateConversationSummary(adminClient, conversation.id, resolvedSummary);
        studentChatPersist = {
          conversationId: conversation.id,
          resolvedSummary,
        };
      } catch (persistErr) {
        console.warn('[student_chatbot] persistence skipped:', persistErr.message);
      }

      logPiiAudit('outbound', { action: 'student_chatbot', outboundPrompt: prompt });
    } else if (action === 'validate_5w1h' && payload) {
      if (!isAiFormValidateEnabled()) {
        return res.status(400).json({ error: 'AI 5W1H 驗證未啟用，請使用表單模式填寫六個欄位。' });
      }

      const fields = payload.fields;
      if (fields && typeof fields === 'object') {
        const formResult = validateW5h1hFields(fields);
        return res.json({ result: formResult });
      }

      const text = String(payload.text || '').trim();
      if (!text) {
        return res.json({
          result: {
            complete: false,
            missing: ['who', 'what', 'when', 'where', 'why', 'how'],
            message: '請填寫備註內容，並涵蓋 5W1H（何人、何事、何時、何地、原因、如何）。',
          },
        });
      }

      prompt = buildValidate5w1hPrompt({
        text,
        context: String(payload.context || '').trim(),
      });
      response_json_schema = VALIDATE_5W1H_JSON_SCHEMA;
    } else if (action === 'timeline_summary' && payload) {
      const studentName = String(payload.student_name || '學生').trim();
      piiMaps = buildAliasMaps({
        students: [{ id: payload.student_id || 'timeline', name_zh: studentName }],
      });
      rehydrateStudents = attachAiAliases(
        [{ id: payload.student_id || 'timeline', name_zh: studentName }],
        piiMaps,
      );
      const alias = piiMaps.realToToken.get(studentName) || studentName;
      const context = maskPhonesInText(redactText(payload.context || '', piiMaps));
      prompt = buildTimelineSummaryPrompt({
        studentName: alias,
        context,
      });

      logPiiAudit('outbound', {
        action: 'timeline_summary',
        studentNameOriginal: studentName,
        studentNameRedacted: alias,
        outboundPrompt: prompt,
      });
    }

    if (listQueryMode) {
      const advicePrompt = buildListAdvicePrompt({
        userMsg: listQueryMode.userMsg,
        listResult: listQueryMode.redactedListForLlm || listQueryMode.listResult,
        studentCount: listQueryMode.studentCount,
        effectiveRole: listQueryMode.effectiveRole,
        conversationContext: listQueryMode.conversationContext || '',
      });

      const adviceBody = buildChatCompletionBody({
        model,
        temperature: 0.25,
        max_tokens: 350,
        stream: wantStream,
        messages: [
          { role: 'system', content: CHATBOT_SYSTEM_MESSAGE },
          { role: 'user', content: advicePrompt },
        ],
      });

      const adviceMeta = { userId: caller.id, role: effectiveRole, action: 'chatbot', mode: 'deterministic_list' };

      logPiiAudit('outbound', {
        action: 'chatbot_list_advice',
        outboundPrompt: advicePrompt,
      });

      if (wantStream) {
        await streamListThenAdvice(res, {
          baseUrl,
          apiKey,
          prefix: `${listQueryMode.listResult}\n\n`,
          requestBody: adviceBody,
          label: 'chatbot_list_advice',
          meta: adviceMeta,
          maps: scopedPiiMaps || piiMaps,
          students: rehydrateStudents,
          auditMeta: { action: 'chatbot_list_advice' },
        });
        return;
      }

      const adviceResult = await callChatCompletions({
        baseUrl,
        apiKey,
        requestBody: { ...adviceBody, stream: false },
        label: 'chatbot_list_advice',
        meta: adviceMeta,
      });

      if (!adviceResult.ok) {
        return res.json({ result: listQueryMode.listResult });
      }

      const rawAdvice = stripLlmThinking(adviceResult.data?.choices?.[0]?.message?.content ?? '');
      const adviceText = normalizeAdviceSection(rawAdvice, scopedPiiMaps || piiMaps, rehydrateStudents);
      logPiiAudit('inbound', {
        action: 'chatbot_list_advice',
        rawFromLlm: rawAdvice,
        deliveredToClient: adviceText.trim(),
      });
      return res.json({ result: listQueryMode.listResult + adviceText });
    }

    if (!prompt) {
      if (action === 'student_chatbot') {
        return res.status(503).json({
          error: '學生 Chatbot 尚未在此 API 版本啟用，請停止舊程序後重新執行 npm run dev。',
        });
      }
      return res.status(400).json({ error: 'Valid action or prompt is required' });
    }

    const systemMessage = action === 'chatbot'
      ? CHATBOT_SYSTEM_MESSAGE
      : action === 'student_chatbot'
        ? STUDENT_CHATBOT_SYSTEM_MESSAGE
      : action === 'timeline_summary'
        ? TIMELINE_SYSTEM_MESSAGE
        : action === 'validate_5w1h'
          ? '你是香港特殊學校紀錄審查助手。只輸出符合 schema 的 JSON，使用繁體中文 message。'
          : null;

    const completionMessages = systemMessage
      ? [{ role: 'system', content: systemMessage }, { role: 'user', content: prompt }]
      : [{ role: 'user', content: prompt }];

    const requestBody = buildChatCompletionBody({
      model,
      temperature: action === 'chatbot' || action === 'student_chatbot' ? 0.25 : action === 'timeline_summary' ? 0.35 : action === 'validate_5w1h' ? 0.1 : 0.3,
      messages: completionMessages,
      max_tokens: action === 'timeline_summary' ? 1400 : action === 'validate_5w1h' ? 400 : action === 'student_chatbot' ? 2000 : 3000,
      stream: wantStream && !response_json_schema,
      response_json_schema,
    });

    const completionMeta = {
      userId: caller.id,
      role: effectiveRole,
      action: action || 'prompt',
    };
    const completionLabel = action === 'chatbot'
      ? 'chatbot_completion'
      : action === 'student_chatbot'
        ? 'student_chatbot_completion'
        : action === 'timeline_summary'
          ? 'timeline_summary'
          : action === 'validate_5w1h'
            ? 'validate_5w1h'
            : 'llm_completion';

    const persistStudentChatReply = async (assistantText) => {
      if (!studentChatPersist?.conversationId || !assistantText?.trim()) return;
      const cleaned = stripStudentChatDisclaimer(assistantText);
      if (!cleaned) return;
      try {
        await appendStudentChatMessages(adminClient, {
          conversationId: studentChatPersist.conversationId,
          assistantText: cleaned,
        });
        if (studentChatPersist.resolvedSummary) {
          await updateConversationSummary(
            adminClient,
            studentChatPersist.conversationId,
            studentChatPersist.resolvedSummary,
          );
        }
      } catch (persistErr) {
        console.warn('[student_chatbot] failed to save assistant reply:', persistErr.message);
      }
    };

    if (wantStream && !response_json_schema) {
      const streamResult = await streamChatCompletionToClient(res, {
        baseUrl,
        apiKey,
        requestBody,
        label: completionLabel,
        meta: completionMeta,
        maps: scopedPiiMaps || piiMaps,
        students: rehydrateStudents,
        auditMeta: { action: completionLabel },
      });
      if (action === 'student_chatbot') {
        await persistStudentChatReply(streamResult?.deliveredToClient);
      }
      return;
    }

    const completionResult = await callChatCompletions({
      baseUrl,
      apiKey,
      requestBody: { ...requestBody, stream: false },
      label: completionLabel,
      meta: completionMeta,
    });

    if (!completionResult.ok) {
      const detail = String(completionResult.errorText || '').trim();
      throw new Error(
        detail
          ? `AI 服務錯誤：${detail.slice(0, 400)}`
          : 'AI 服務暫時無法使用，請稍後再試。',
      );
    }

    const responseData = completionResult.data;
    const message = responseData.choices?.[0]?.message ?? {};
    let content = message.content ?? '';
    content = stripLlmThinking(content);
    const rawFromLlm = content;
    if (scopedPiiMaps || piiMaps || rehydrateStudents.length) {
      content = rehydrateForClient(content, scopedPiiMaps || piiMaps, rehydrateStudents);
    }
    if (scopedPiiMaps || piiMaps || rehydrateStudents.length) {
      logPiiAudit('inbound', {
        action: action || 'prompt',
        rawFromLlm,
        deliveredToClient: content,
      });
    }

    let result = content;
    if (response_json_schema) {
        try {
            result = JSON.parse(content);
        } catch (e) {
            console.error('Failed to parse JSON response:', content);
            throw new Error('Invalid JSON response from LLM');
        }
    }

    if (action === 'student_chatbot') {
      await persistStudentChatReply(content);
      return res.json({
        result,
        disclaimer: STUDENT_CHAT_DISCLAIMER,
        conversation_id: studentChatPersist?.conversationId || null,
      });
    }

    res.json({ result });
  } catch (error) {
    console.error('Server error invoking LLM:', error);
    res.status(500).json({ error: error.message || 'Unknown error' });
  }
});

// Admin: create user directly (no invite email)
app.post('/api/admin/create-user', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: '未授權：缺少令牌' });

    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
      return res.status(500).json({ error: '伺服器配置錯誤' });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: caller } } = await userClient.auth.getUser();
    if (!caller) return res.status(401).json({ error: '未授權：無效令牌' });

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: callerProfile } = await adminClient
      .from('users').select('role').eq('auth_user_id', caller.id).maybeSingle();

    // Also check by email as fallback (demo/seed users may not have auth_user_id linked)
    let effectiveRole = callerProfile?.role;
    if (!effectiveRole && caller.email) {
      const { data: byEmail } = await adminClient
        .from('users').select('role').eq('email', caller.email).maybeSingle();
      effectiveRole = byEmail?.role;
    }

    const ADMIN_ROLES = ['admin', 'principal', 'vice_principal', 'assistant_principal'];
    if (!effectiveRole || !ADMIN_ROLES.includes(effectiveRole)) {
      return res.status(403).json({ error: '權限不足：只有管理員可以新增用戶' });
    }

    const { email, password, full_name, role, can_use_ai } = req.body;
    if (!email || !password) return res.status(400).json({ error: '電郵和密碼為必填項' });
    if (password.length < 6) return res.status(400).json({ error: '密碼長度至少為 6 個字元' });

    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: full_name || email.split('@')[0], role: role || 'authenticated' },
    });

    if (authError) {
      const msg = authError.message.includes('already been registered')
        ? '此電郵已被註冊' : authError.message;
      return res.status(400).json({ error: msg });
    }

    // Update the profile table for can_use_ai
    await adminClient.from('users').update({ can_use_ai: can_use_ai !== false }).eq('auth_user_id', authData.user.id);

    res.json({ success: true, user: { id: authData.user.id, email: authData.user.email } });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ error: error.message || '建立用戶時發生錯誤' });
  }
});

// Case 46: training_library bulk import (preview + commit)
app.post('/api/training-library/import', async (req, res) => {
  try {
    const auth = await authenticateStaffRequest(req);
    if (auth.error) {
      return res.status(auth.error.status).json({ error: auth.error.message });
    }

    const { caller, adminClient, userProfile, actualRole } = auth;
    const {
      rows: bodyRows,
      dryRun = true,
      duplicateStrategy = 'skip',
      translateMissing = false,
      impersonate_role: impersonateRole,
    } = req.body || {};

    let importRows = bodyRows;
    const parseErrors = [];
    if (Array.isArray(bodyRows?.[0])) {
      const parsed = parseSheetRows(bodyRows);
      importRows = parsed.rows;
      if (parsed.errors?.length) {
        for (const msg of parsed.errors) parseErrors.push({ line: 0, issues: [msg] });
      }
    }

    if (!Array.isArray(importRows) || importRows.length === 0) {
      return res.status(400).json({ error: '沒有可匯入的資料列。' });
    }

    const effectiveRole = resolveEffectiveRole(actualRole, impersonateRole);
    const canEditType = (type) => canEditTrainingLibraryType(effectiveRole, type);

    const demoTenantId = userProfile?.role === 'demo_admin' ? caller.id : null;
    let existingQuery = adminClient
      .from('training_library')
      .select('id, item_id, type, stage, title, language_code');
    existingQuery = demoTenantId
      ? existingQuery.eq('demo_tenant_id', demoTenantId)
      : existingQuery.is('demo_tenant_id', null);
    const { data: existingItems, error: existingError } = await existingQuery;
    if (existingError) {
      return res.status(500).json({ error: existingError.message || '無法讀取現有訓練資料' });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    const model = process.env.OPENAI_MODEL || 'openai/gpt-4.1-mini';
    let baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
    if (baseUrl.endsWith('/chat/completions')) {
      baseUrl = baseUrl.replace(/\/chat\/completions$/, '');
    }

    let translateFn = null;
    if (translateMissing) {
      if (!apiKey) {
        return res.status(400).json({ error: '未設定 OPENAI_API_KEY，無法自動翻譯缺失語言。' });
      }
      translateFn = await makeTrainingTranslateFn({
        baseUrl,
        apiKey,
        model,
        meta: { userId: caller.id, action: 'training_library_import' },
      });
    }

    const { preview, errors } = await processTrainingLibraryImport({
      rows: importRows,
      canEditType,
      existingItems: existingItems || [],
      duplicateStrategy,
      translateMissing: Boolean(translateFn),
      translateFn,
    });

    const allErrors = [...parseErrors, ...errors];

    if (dryRun) {
      return res.json({
        dryRun: true,
        preview,
        errors: allErrors,
        summary: {
          total: preview.length,
          ok: preview.filter((p) => p.status === 'ok').length,
          error: preview.filter((p) => p.status === 'error').length,
          willInsert: preview.filter((p) => p.status === 'ok' && p.action === 'insert').length,
          willUpdate: preview.filter((p) => p.status === 'ok' && p.action === 'update').length,
          willSkip: preview.filter((p) => p.status === 'ok' && p.action === 'skip').length,
        },
      });
    }

    const log = [];
    let success = 0;
    let failed = 0;
    let skipped = 0;
    let updated = 0;
    const itemKeyMap = new Map();

    for (const item of preview) {
      if (item.status !== 'ok') {
        failed += 1;
        log.push({
          lineStart: item.lineStart,
          type: item.type,
          title: item.title,
          status: 'failed',
          reason: item.issues?.join('；') || '驗證失敗',
        });
        continue;
      }
      if (item.action === 'skip') {
        skipped += 1;
        log.push({
          lineStart: item.lineStart,
          type: item.type,
          title: item.title,
          status: 'skipped',
          reason: '重複項目已略過',
        });
        continue;
      }

      const item_id = item.existingItemId
        || normalizeItemKeyToUuid(item.item_key, itemKeyMap);
      const payload = {
        ...recordToDbPayload(item, demoTenantId),
        item_id,
      };
      try {
        if (item.action === 'update' && item.existingId) {
          const { error: updateError } = await adminClient
            .from('training_library')
            .update(payload)
            .eq('id', item.existingId);
          if (updateError) throw updateError;
          updated += 1;
          log.push({
            lineStart: item.lineStart,
            type: item.type,
            title: payload.title,
            status: 'updated',
          });
        } else {
          const { error: insertError } = await adminClient
            .from('training_library')
            .insert(payload);
          if (insertError) throw insertError;
          success += 1;
          log.push({
            lineStart: item.lineStart,
            type: item.type,
            title: payload.title,
            status: 'inserted',
          });
        }
      } catch (err) {
        failed += 1;
        log.push({
          lineStart: item.lineStart,
          type: item.type,
          title: item.title,
          status: 'failed',
          reason: err.message || '寫入失敗',
        });
      }
    }

    return res.json({
      dryRun: false,
      preview,
      errors: allErrors,
      log,
      summary: { success, updated, skipped, failed, total: preview.length },
    });
  } catch (error) {
    console.error('Training library import error:', error);
    return res.status(500).json({ error: error.message || '匯入時發生錯誤' });
  }
});

// Case 47: export training_library rows (xlsx)
app.get('/api/training-library/export', async (req, res) => {
  try {
    const auth = await authenticateStaffRequest(req);
    if (auth.error) return res.status(auth.error.status).json({ error: auth.error.message });
    const { caller, adminClient, userProfile, actualRole } = auth;

    const scope = String(req.query.scope || 'current');
    const type = String(req.query.type || '').trim();
    const includeMediaPaths = String(req.query.includeMediaPaths || '') === '1';

    const demoTenantId = userProfile?.role === 'demo_admin' ? caller.id : null;
    let query = adminClient
      .from('training_library')
      .select('id, item_id, type, stage, stage_order, category, title, description, method, language_code')
      .order('type', { ascending: true })
      .order('stage_order', { ascending: true })
      .order('title', { ascending: true });
    query = demoTenantId ? query.eq('demo_tenant_id', demoTenantId) : query.is('demo_tenant_id', null);
    if (scope === 'current' && type) query = query.eq('type', type);

    const { data: rows, error } = await query;
    if (error) return res.status(500).json({ error: error.message || '匯出失敗' });

    const roleCanViewType = (t) => canEditTrainingLibraryType(actualRole, t) || ['admin', 'principal', 'vice_principal', 'assistant_principal', 'demo_admin'].includes(actualRole);
    const filtered = (rows || []).filter((r) => roleCanViewType(r.type));
    const ids = filtered.map((r) => r.id);
    let mediaByItem = new Map();
    if (ids.length > 0) {
      const { data: mediaRows } = await adminClient
        .from('training_library_media')
        .select('training_item_id, file_name, storage_path')
        .in('training_item_id', ids)
        .order('sort_order', { ascending: true });
      mediaByItem = (mediaRows || []).reduce((acc, m) => {
        if (!acc.has(m.training_item_id)) acc.set(m.training_item_id, []);
        acc.get(m.training_item_id).push(m);
        return acc;
      }, new Map());
    }

    const exportRows = filtered.map((r) => {
      const media = mediaByItem.get(r.id) || [];
      const out = {
        item_key: r.item_id,
        type: r.type,
        stage: r.stage,
        stage_order: r.stage_order,
        category: r.category || '',
        title: r.title,
        description: r.description || '',
        method: r.method || '',
        language_code: r.language_code,
        media_files: media.map((m) => m.file_name).join('; '),
      };
      if (includeMediaPaths) out.media_paths = media.map((m) => m.storage_path).join('; ');
      return out;
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportRows);
    XLSX.utils.book_append_sheet(wb, ws, '匯出資料');
    const info = XLSX.utils.aoa_to_sheet([
      ['欄位說明'],
      ['每列為一種語言版本，language_code 僅支援 zh-HK / en-US。'],
      ['item_key 為同一邏輯項目的分組鍵（對應 training_library.item_id）。'],
    ]);
    XLSX.utils.book_append_sheet(wb, info, '說明');
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const fileType = scope === 'current' && type ? type : 'all';
    const yyyyMMdd = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const downloadName = `訓練目標_${yyyyMMdd}_${fileType}.xlsx`;
    const asciiDownloadName = `training_library_${yyyyMMdd}_${fileType}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiDownloadName}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
    );
    return res.send(buffer);
  } catch (err) {
    console.error('training-library export error:', err);
    return res.status(500).json({ error: err.message || '匯出失敗' });
  }
});

// Case 43/44: media CRUD for training_library items
app.get('/api/training-library/media/:trainingItemId', async (req, res) => {
  try {
    const auth = await authenticateStaffRequest(req);
    if (auth.error) return res.status(auth.error.status).json({ error: auth.error.message });
    const { adminClient, userProfile, caller } = auth;
    const trainingItemId = String(req.params.trainingItemId || '').trim();
    if (!trainingItemId) return res.status(400).json({ error: '缺少訓練項目 ID' });

    const demoTenantId = userProfile?.role === 'demo_admin' ? caller.id : null;
    let itemQ = adminClient.from('training_library').select('id').eq('id', trainingItemId);
    itemQ = demoTenantId ? itemQ.eq('demo_tenant_id', demoTenantId) : itemQ.is('demo_tenant_id', null);
    const { data: item } = await itemQ.maybeSingle();
    if (!item) return res.status(404).json({ error: '找不到訓練項目' });

    const { data, error } = await adminClient
      .from('training_library_media')
      .select('*')
      .eq('training_item_id', trainingItemId)
      .order('sort_order', { ascending: true })
      .order('created_date', { ascending: false });
    if (error) return res.status(500).json({ error: error.message || '載入媒體失敗' });
    return res.json({ items: data || [] });
  } catch (err) {
    return res.status(500).json({ error: err.message || '載入媒體失敗' });
  }
});

app.post('/api/training-library/media', async (req, res) => {
  try {
    const auth = await authenticateStaffRequest(req);
    if (auth.error) return res.status(auth.error.status).json({ error: auth.error.message });
    const { adminClient, actualRole } = auth;
    const { training_item_id, file_name, storage_path, mime_type, file_size, media_kind, title, sort_order = 0 } = req.body || {};
    if (!training_item_id || !file_name || !storage_path) {
      return res.status(400).json({ error: '缺少必要欄位（training_item_id/file_name/storage_path）' });
    }

    const { data: item, error: itemError } = await adminClient
      .from('training_library')
      .select('id, type')
      .eq('id', training_item_id)
      .single();
    if (itemError || !item) return res.status(404).json({ error: '找不到訓練項目' });
    if (!canEditTrainingLibraryType(actualRole, item.type)) {
      return res.status(403).json({ error: '您沒有上傳媒體的權限。' });
    }

    const { data, error } = await adminClient
      .from('training_library_media')
      .insert({
        training_item_id,
        file_name,
        storage_path,
        mime_type: mime_type || null,
        file_size: file_size || null,
        media_kind: media_kind || null,
        title: title || null,
        sort_order: Number(sort_order) || 0,
      })
      .select('*')
      .single();
    if (error) return res.status(500).json({ error: error.message || '新增媒體失敗' });
    return res.json({ item: data });
  } catch (err) {
    return res.status(500).json({ error: err.message || '新增媒體失敗' });
  }
});

app.delete('/api/training-library/media/:mediaId', async (req, res) => {
  try {
    const auth = await authenticateStaffRequest(req);
    if (auth.error) return res.status(auth.error.status).json({ error: auth.error.message });
    const { adminClient, actualRole } = auth;
    const mediaId = String(req.params.mediaId || '').trim();
    if (!mediaId) return res.status(400).json({ error: '缺少媒體 ID' });

    const { data: media, error: mediaErr } = await adminClient
      .from('training_library_media')
      .select('id, storage_path, training_item_id')
      .eq('id', mediaId)
      .single();
    if (mediaErr || !media) return res.status(404).json({ error: '找不到媒體' });
    const { data: item, error: itemError } = await adminClient
      .from('training_library')
      .select('type')
      .eq('id', media.training_item_id)
      .single();
    if (itemError || !item) return res.status(404).json({ error: '找不到關聯訓練項目' });
    const mediaType = item.type;
    if (!canEditTrainingLibraryType(actualRole, mediaType)) {
      return res.status(403).json({ error: '您沒有刪除媒體的權限。' });
    }

    if (media.storage_path) {
      await adminClient.storage.from('documents').remove([media.storage_path]);
    }
    const { error: delErr } = await adminClient.from('training_library_media').delete().eq('id', mediaId);
    if (delErr) return res.status(500).json({ error: delErr.message || '刪除媒體失敗' });
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || '刪除媒體失敗' });
  }
});

function calcStudentAge(dob) {
  if (!dob) return null;
  const today = new Date();
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return age;
}

async function fetchStudentsForQuery(adminClient, userProfile, caller) {
  const demoTenantId = userProfile?.role === 'demo_admin' ? caller.id : null;
  let query = adminClient
    .from('students')
    .select('id, student_code, student_id, name_zh, name_en, class_name, gender, nationality, status, date_of_birth')
    .neq('status', '已封存')
    .order('name_zh', { ascending: true });
  if (demoTenantId) {
    query = query.eq('demo_tenant_id', demoTenantId);
  } else {
    query = query.is('demo_tenant_id', null);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map((s) => ({ ...s, age: calcStudentAge(s.date_of_birth) }));
}

async function runStudentQuery(adminClient, userProfile, caller, filterInput) {
  const parsed = validateFilterQuery(filterInput);
  if (!parsed.ok) {
    const err = new Error(parsed.error || 'Invalid filter');
    err.status = parsed.status || 400;
    throw err;
  }

  const students = await fetchStudentsForQuery(adminClient, userProfile, caller);
  const studentIds = students.map((s) => s.id);

  let skillRatings = [];
  let goals = [];
  if (studentIds.length > 0) {
    const [{ data: ratings }, { data: goalRows }] = await Promise.all([
      adminClient.from('student_skill_ratings').select('student_id, type, dimension, skill_dimension_id, score').in('student_id', studentIds),
      adminClient.from('student_goals').select('student_id, title, type').in('student_id', studentIds),
    ]);
    skillRatings = ratings || [];
    goals = goalRows || [];
  }

  const filtered = applyStudentFilter(students, parsed.filter, { skillRatings, goals });
  return { filter: parsed.filter, students: filtered };
}

// Part 3 Case 35/37: safe student query + export
app.post('/api/students/query', async (req, res) => {
  try {
    const auth = await authenticateStaffRequest(req);
    if (auth.error) return res.status(auth.error.status).json({ error: auth.error.message });

    const result = await runStudentQuery(auth.adminClient, auth.userProfile, auth.caller, req.body?.filter || {});
    return res.json({ total: result.students.length, students: result.students });
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ error: err.message || '查詢失敗' });
  }
});

app.post('/api/students/export', async (req, res) => {
  try {
    const auth = await authenticateStaffRequest(req);
    if (auth.error) return res.status(auth.error.status).json({ error: auth.error.message });

    const result = await runStudentQuery(auth.adminClient, auth.userProfile, auth.caller, req.body?.filter || {});
    const exportRows = result.students.map(studentToExportRow);
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportRows);
    XLSX.utils.book_append_sheet(wb, ws, '學生報表');
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const yyyyMMdd = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const downloadName = `學生報表_${yyyyMMdd}.xlsx`;
    const asciiDownloadName = `students_${yyyyMMdd}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${asciiDownloadName}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`);
    return res.send(buffer);
  } catch (err) {
    const status = err.status || 500;
    return res.status(status).json({ error: err.message || '匯出失敗' });
  }
});

// Basic health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    aiFormValidateEnabled: isAiFormValidateEnabled(),
    features: ['validate_5w1h', 'chatbot', 'timeline_summary', 'student_chatbot', 'training_library_import', 'training_library_export', 'training_library_media', 'student_query', 'student_export'],
  });
});

// Serve frontend in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));

  // Catch-all route to serve React app for any unknown routes (SPA routing)
  app.get(/(.*)/, (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
}

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT} (listening on all interfaces)`);
});

server.on('error', (err) => {
  if (err?.code === 'EADDRINUSE') {
    console.error(`[API] Port ${PORT} is already in use. Stop the other server or change PORT.`);
  } else {
    console.error('[API] Server failed to start:', err);
  }
  process.exit(1);
});

// Keep alive when spawned under concurrently/npm (non-TTY stdin may otherwise end the process on Windows)
if (!process.stdin.isTTY) {
  process.stdin.resume();
}

// Node's HTTP server defaults include a finite request timeout (e.g. 5 minutes).
// LLM calls can exceed that; 0 disables these timeouts for long upstream waits.
server.requestTimeout = 0;
server.headersTimeout = 0;
