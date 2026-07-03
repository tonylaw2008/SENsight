import {
  DEFAULT_TRAINING_LIBRARY_LANGUAGE,
  TRAINING_LIBRARY_LANGUAGE_CODES,
} from '@/lib/trainingLibraryLanguages';

const STORAGE_KEY = 'training_library_language';

export function getTrainingLibraryLanguage() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return TRAINING_LIBRARY_LANGUAGE_CODES.includes(value) ? value : DEFAULT_TRAINING_LIBRARY_LANGUAGE;
  } catch {
    return DEFAULT_TRAINING_LIBRARY_LANGUAGE;
  }
}

export function setTrainingLibraryLanguage(code) {
  if (!TRAINING_LIBRARY_LANGUAGE_CODES.includes(code)) return;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // ignore quota / private mode
  }
}
