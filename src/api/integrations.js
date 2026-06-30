import { supabase } from './supabaseClient';

export async function uploadFile({ file }) {
  const timestamp = Date.now();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `uploads/${timestamp}_${safeName}`;

  const { data, error } = await supabase.storage
    .from('documents')
    .upload(path, file, { upsert: false });

  if (error) throw error;

  const { data: publicUrlData } = supabase.storage
    .from('documents')
    .getPublicUrl(data.path);

  return { file_url: publicUrlData.publicUrl };
}

async function getLlmAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const headers = { 'Content-Type': 'application/json' };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }
  return headers;
}

async function parseHttpError(response) {
  const raw = await response.text();
  if (!raw) {
    if (response.status >= 500) {
      return '後端 API 無法連線或發生內部錯誤。請執行 `npm run dev`（或 `npm run dev:api`），並查看 API 終端機的錯誤訊息。';
    }
    if (response.status === 401) return '登入已過期，請重新登入後再試。';
    if (response.status === 403) return '您沒有使用 AI 功能的權限。';
    return `請求失敗（HTTP ${response.status}）`;
  }
  try {
    const data = JSON.parse(raw);
    if (data?.error) return data.error;
  } catch {
    // not JSON
  }
  return `Server returned ${response.status}: ${raw}`;
}

export async function invokeLLM({ prompt, action, payload, response_json_schema, stream = false, onDelta }) {
  const baseUrl = import.meta.env.VITE_API_URL || '';
  const headers = await getLlmAuthHeaders();

  try {
    if (stream && onDelta) {
      const response = await fetch(`${baseUrl}/api/llm`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt, action, payload, response_json_schema, stream: true }),
      });

      if (!response.ok) {
        throw new Error(await parseHttpError(response));
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      const processSseLine = (line) => {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) return;
        const payloadStr = trimmed.slice(5).trim();
        if (payloadStr === '[DONE]') return;
        try {
          const parsed = JSON.parse(payloadStr);
          if (parsed.error) throw new Error(parsed.error);
          if (parsed.replace !== undefined) {
            fullText = parsed.replace;
            onDelta('', fullText);
          } else if (parsed.delta) {
            fullText += parsed.delta;
            onDelta(parsed.delta, fullText);
          }
        } catch (e) {
          if (e instanceof SyntaxError) return;
          throw e;
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          processSseLine(line);
        }
      }

      if (buffer.trim()) {
        processSseLine(buffer);
      }

      return fullText;
    }

    const response = await fetch(`${baseUrl}/api/llm`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ prompt, action, payload, response_json_schema, stream: false }),
    });

    if (!response.ok) {
      throw new Error(await parseHttpError(response));
    }

    const data = await response.json();
    return data.result !== undefined ? data.result : data;
  } catch (error) {
    if (error?.name === 'TypeError' && /fetch|network|Failed to fetch/i.test(error.message || '')) {
      throw new Error('後端 API 無法連線。請在專案目錄執行 `npm run dev` 或 `npm run dev:api`，確認 port 4000 有在運行。');
    }
    console.error('Error invoking LLM from server:', error);
    throw error;
  }
}

export async function extractDataFromUploadedFile() {
  console.warn('extractDataFromUploadedFile is not implemented for Supabase yet.');
  return { data: [] };
}
