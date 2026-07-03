import { supabase } from '@/api/supabaseClient';

export async function listMilestoneMedia(milestoneId) {
  if (!milestoneId) return [];
  const { data, error } = await supabase
    .from('milestone_media')
    .select('*')
    .eq('milestone_id', milestoneId)
    .order('created_date', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createMilestoneMedia(payload) {
  const { data, error } = await supabase
    .from('milestone_media')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteMilestoneMedia(id) {
  const { error } = await supabase.from('milestone_media').delete().eq('id', id);
  if (error) throw error;
}
