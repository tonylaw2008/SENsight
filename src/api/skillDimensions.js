import { supabase } from '@/api/supabaseClient';

export const SKILL_DIMENSION_TYPES = ['PT', 'OT', 'ST', '班主任'];

export async function listSkillDimensions(type) {
  let query = supabase
    .from('skill_dimensions')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (type) query = query.eq('type', type);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function createSkillDimension(payload) {
  const { data, error } = await supabase.from('skill_dimensions').insert(payload).select().single();
  if (error) throw error;
  return data;
}

export async function updateSkillDimension(id, payload) {
  const { data, error } = await supabase.from('skill_dimensions').update(payload).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function findSkillDimensionUsage(dimension) {
  const { data, error } = await supabase
    .from('student_skill_ratings')
    .select('id, student_id, type, dimension, rated_date, rated_by, skill_dimension_id')
    .eq('type', dimension.type);
  if (error) throw error;
  return (data || []).filter((r) => r.skill_dimension_id === dimension.id || r.dimension === dimension.name);
}

export async function deleteSkillDimension(id) {
  const { error } = await supabase.from('skill_dimensions').delete().eq('id', id);
  if (error) throw error;
}
