import { supabase } from './supabaseClient';

function parseSortParam(sort) {
  if (!sort) return null;
  const descending = sort.startsWith('-');
  const column = descending ? sort.slice(1) : sort;
  return { column, ascending: !descending };
}

function applyConditions(query, conditions = {}) {
  return Object.entries(conditions).reduce((q, [key, value]) => {
    if (value === undefined || value === null) return q;
    if (Array.isArray(value)) return q.in(key, value);
    return q.eq(key, value);
  }, query);
}

const I18N_COLUMNS = ['stage_en', 'category_en', 'title_en', 'description_en', 'method_en'];

function stripI18nFields(record) {
  const out = { ...record };
  for (const col of I18N_COLUMNS) delete out[col];
  return out;
}

function hasI18nFields(record) {
  return I18N_COLUMNS.some((col) => record?.[col] != null && record[col] !== '');
}

function isMissingColumnError(error, column) {
  const msg = String(error?.message || error?.details || '').toLowerCase();
  return msg.includes(String(column).toLowerCase()) || msg.includes('column') && msg.includes('schema cache');
}

function createEntity(tableName, defaultSelect = '*') {
  return {
    async list(sort, limit) {
      let query = supabase.from(tableName).select(defaultSelect);
      if (sort) {
        const { column, ascending } = parseSortParam(sort);
        query = query.order(column, { ascending });
      }
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },

    async filter(conditions, sort, limit) {
      let query = supabase.from(tableName).select(defaultSelect);
      query = applyConditions(query, conditions);
      if (sort) {
        const { column, ascending } = parseSortParam(sort);
        query = query.order(column, { ascending });
      }
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },

    async get(id) {
      const { data, error } = await supabase
        .from(tableName)
        .select(defaultSelect)
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },

    async create(record) {
      const { data, error } = await supabase
        .from(tableName)
        .insert(record)
        .select()
        .single();
      if (!error) return data;
      if (record?.language_code && isMissingColumnError(error, 'language_code')) {
        const { language_code, ...rest } = record;
        const retry = await supabase.from(tableName).insert(rest).select().single();
        if (retry.error) throw retry.error;
        return retry.data;
      }
      if (record?.item_id && isMissingColumnError(error, 'item_id')) {
        const { item_id, ...rest } = record;
        const retry = await supabase.from(tableName).insert(rest).select().single();
        if (retry.error) throw retry.error;
        return retry.data;
      }
      if (hasI18nFields(record) && isMissingColumnError(error, 'stage_en')) {
        const retry = await supabase.from(tableName).insert(stripI18nFields(record)).select().single();
        if (retry.error) throw retry.error;
        return retry.data;
      }
      if (record?.w5h1h && isMissingColumnError(error, 'w5h1h')) {
        const { w5h1h, ...rest } = record;
        const retry = await supabase.from(tableName).insert(rest).select().single();
        if (retry.error) throw retry.error;
        return retry.data;
      }
      throw error;
    },

    async update(id, fields) {
      const { data, error } = await supabase
        .from(tableName)
        .update(fields)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async delete(id) {
      const { error } = await supabase.from(tableName).delete().eq('id', id);
      if (error) throw error;
    },

    async bulkCreate(items) {
      const { data, error } = await supabase
        .from(tableName)
        .insert(items)
        .select();
      if (error) throw error;
      return data ?? [];
    },
  };
}

export const User = createEntity('users');
export const Student = createEntity('students');
export const TrainingLibraryItem = createEntity('training_library');
export const ContactLog = createEntity('contact_logs');
export const Milestone = createEntity('milestones');
export const Notification = createEntity('notifications');
export const NotificationRead = createEntity('notification_reads');
export const WatchGroup = createEntity('watch_groups');
export const WatchGroupStudent = createEntity('watch_group_students');
export const StudentGoal = createEntity('student_goals');
export const StudentGoalScore = createEntity('student_goal_scores');
export const AnnualReport = createEntity('annual_reports');
export const StudentSkillRating = createEntity('student_skill_ratings');
export const UnreadNotification = createEntity('unread_notifications');
