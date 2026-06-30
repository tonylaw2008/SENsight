import { supabase } from './supabaseClient';

async function authHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const headers = { 'Content-Type': 'application/json' };
  if (session?.access_token) {
    headers.Authorization = `Bearer ${session.access_token}`;
  }
  return headers;
}

async function parseError(response) {
  const raw = await response.text();
  try {
    const data = JSON.parse(raw);
    if (data?.error) return data.error;
  } catch {
    // not JSON
  }
  if (response.status === 401) return '登入已過期，請重新登入。';
  return raw || `請求失敗（HTTP ${response.status}）`;
}

export async function previewTrainingLibraryImport({
  rows,
  duplicateStrategy = 'skip',
  translateMissing = false,
  impersonateRole,
}) {
  const baseUrl = import.meta.env.VITE_API_URL || '';
  const response = await fetch(`${baseUrl}/api/training-library/import`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({
      rows,
      dryRun: true,
      duplicateStrategy,
      translateMissing,
      impersonate_role: impersonateRole,
    }),
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export async function commitTrainingLibraryImport({
  rows,
  duplicateStrategy = 'skip',
  translateMissing = false,
  impersonateRole,
}) {
  const baseUrl = import.meta.env.VITE_API_URL || '';
  const response = await fetch(`${baseUrl}/api/training-library/import`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({
      rows,
      dryRun: false,
      duplicateStrategy,
      translateMissing,
      impersonate_role: impersonateRole,
    }),
  });
  if (!response.ok) throw new Error(await parseError(response));
  return response.json();
}

export function buildImportLogCsv(log = [], errors = []) {
  const lines = ['line,type,title,status,reason'];
  for (const entry of log) {
    const reason = (entry.reason || '').replace(/"/g, '""');
    lines.push(`${entry.lineStart || ''},"${entry.type || ''}","${(entry.title || '').replace(/"/g, '""')}",${entry.status},"${reason}"`);
  }
  for (const err of errors) {
    const reason = (err.issues || []).join('；').replace(/"/g, '""');
    lines.push(`${err.line || ''},,,error,"${reason}"`);
  }
  return lines.join('\n');
}
