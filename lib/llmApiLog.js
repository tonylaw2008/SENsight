import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.join(__dirname, '..', 'logs');
const LOG_FILE = process.env.LLM_LOG_FILE || path.join(LOG_DIR, 'ai-api.log');

function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function truncate(text, max = 2000) {
  const s = String(text ?? '');
  return s.length > max ? `${s.slice(0, max)}…[truncated]` : s;
}

/**
 * @param {'client_request'|'request'|'response'|'response_stream_start'|'response_stream_end'|'error'} event
 */
export function sanitizeLogMeta(meta = {}) {
  const safe = { ...meta };
  delete safe.userEmail;
  delete safe.userMsgPreview;
  delete safe.studentNames;
  delete safe.contentPreview;
  if (safe.userId) safe.userId = String(safe.userId).slice(0, 8) + '…';
  return safe;
}

export function logAiApi(event, data = {}) {
  const entry = {
    ts: new Date().toISOString(),
    event,
    ...sanitizeLogMeta(data),
  };
  const line = JSON.stringify(entry);
  console.log(`[AI-API] ${event}`, line);

  if (process.env.LLM_LOG_TO_FILE === 'false') return;

  try {
    ensureLogDir();
    fs.appendFileSync(LOG_FILE, `${line}\n`, 'utf8');
  } catch (err) {
    console.error('[AI-API] Failed to write log file:', err.message);
  }
}

export function summarizeMessages(messages = []) {
  return messages.map((m) => ({
    role: m.role,
    length: String(m.content || '').length,
  }));
}

/** Full message bodies for privacy verification — only when LLM_LOG_VERBOSE=true. */
export function verboseMessages(messages = []) {
  return messages.map((m) => ({
    role: m.role,
    content: truncate(m.content, 4000),
  }));
}

/**
 * Call OpenAI-compatible /chat/completions with full request/response logging.
 * For stream:true, returns { ok, response } without consuming the body.
 * For stream:false, returns { ok, data } with parsed JSON.
 */
export async function callChatCompletions({
  baseUrl,
  apiKey,
  requestBody,
  label,
  meta = {},
}) {
  const url = `${baseUrl}/chat/completions`;
  const started = Date.now();
  const body = { ...requestBody };

  logAiApi('request', {
    label,
    url,
    model: body.model,
    stream: Boolean(body.stream),
    temperature: body.temperature,
    max_tokens: body.max_tokens,
    reasoning_effort: body.reasoning_effort,
    hasJsonSchema: Boolean(body.response_format),
    messages: summarizeMessages(body.messages),
    ...(process.env.LLM_LOG_VERBOSE === 'true' && {
      messagesFull: verboseMessages(body.messages),
    }),
    ...meta,
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const durationMs = Date.now() - started;

  if (!response.ok) {
    const errorText = await response.text();
    logAiApi('error', {
      label,
      status: response.status,
      durationMs,
      error: truncate(errorText, 1000),
      ...meta,
    });
    return { ok: false, response, errorText, durationMs };
  }

  if (body.stream) {
    logAiApi('response_stream_start', {
      label,
      status: response.status,
      durationMs,
      ...meta,
    });
    return { ok: true, response, durationMs, label, meta, stream: true };
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content ?? '';

  logAiApi('response', {
    label,
    status: response.status,
    durationMs,
    usage: data.usage ?? null,
    finishReason: data.choices?.[0]?.finish_reason ?? null,
    contentLength: content.length,
    ...meta,
  });

  return { ok: true, data, durationMs, stream: false };
}

export function logStreamEnd({ label, meta, durationMs, charCount }) {
  logAiApi('response_stream_end', {
    label,
    durationMs,
    charCount,
    ...meta,
  });
}
