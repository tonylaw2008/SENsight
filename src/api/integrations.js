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

export async function invokeLLM({ prompt, action, payload, response_json_schema, stream = false, onDelta }) {
  try {
    const baseUrl = import.meta.env.VITE_API_URL || '';
    const headers = await getLlmAuthHeaders();

    if (stream && onDelta) {
      const response = await fetch(`${baseUrl}/api/llm`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt, action, payload, response_json_schema, stream: true }),
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}: ${await response.text()}`);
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
      throw new Error(`Server returned ${response.status}: ${await response.text()}`);
    }

    const data = await response.json();
    return data.result !== undefined ? data.result : data;
  } catch (error) {
    console.error('Error invoking LLM from server:', error);
    throw error;
  }
}

export async function extractDataFromUploadedFile() {
  console.warn('extractDataFromUploadedFile is not implemented for Supabase yet.');
  return { data: [] };
}
