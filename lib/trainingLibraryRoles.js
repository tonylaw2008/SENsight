/** Server-side edit permissions for training_library (mirrors TrainingLibrary.jsx CAN_EDIT). */

const LIBRARY_EDIT_BY_TYPE = {
  PT: ['pt', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  OT: ['ot', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  ST: ['st', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  遊戲治療: ['class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal', 'nurse'],
  情緒治療: ['class_teacher', 'social_worker', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  行為治療: ['class_teacher', 'social_worker', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
  學科: ['subject_teacher', 'subject_head', 'class_teacher', 'admin', 'principal', 'vice_principal', 'assistant_principal'],
};

export function canEditTrainingLibraryType(role, type) {
  if (role === 'demo_admin') return true;
  const allowed = LIBRARY_EDIT_BY_TYPE[type];
  if (!allowed) return false;
  return allowed.includes(role);
}
