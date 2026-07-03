import { supabase } from '@/api/supabaseClient';

const BUCKET = 'documents';
const SIGNED_URL_TTL_SEC = 3600;

/** Open training media in a new tab; prefers signed URL, falls back to public URL. */
export async function openTrainingMediaUrl(storagePath) {
  if (!storagePath) return;
  try {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(storagePath, SIGNED_URL_TTL_SEC);
    if (!error && data?.signedUrl) {
      window.open(data.signedUrl, '_blank', 'noopener');
      return;
    }
  } catch {
    // fall through to public URL
  }
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
  if (data?.publicUrl) window.open(data.publicUrl, '_blank', 'noopener');
}
