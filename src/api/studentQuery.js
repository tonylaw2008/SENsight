import { supabase } from '@/api/supabaseClient';

async function authHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error('請先登入');
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

export async function queryStudents(filter) {
  const headers = await authHeaders();
  const res = await fetch('/api/students/query', {
    method: 'POST',
    headers,
    body: JSON.stringify({ filter }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '查詢失敗');
  return data;
}

export async function exportStudentsExcel(filter) {
  const headers = await authHeaders();
  const res = await fetch('/api/students/export', {
    method: 'POST',
    headers,
    body: JSON.stringify({ filter }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || '匯出失敗');
  }
  const blob = await res.blob();
  const dispo = res.headers.get('Content-Disposition') || '';
  const match = dispo.match(/filename\*=UTF-8''([^;]+)|filename="([^"]+)"/i);
  const filename = decodeURIComponent(match?.[1] || match?.[2] || `學生報表_${Date.now()}.xlsx`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
