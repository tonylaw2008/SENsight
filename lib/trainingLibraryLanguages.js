/** training_library.language_code — Postgres enum training_library_language */

export const TRAINING_LIBRARY_LANGUAGES = /** @type {const} */ ({
  ZH_HK: 'zh-HK',
  EN_US: 'en-US',
});

export const TRAINING_LIBRARY_LANGUAGE_CODES = [
  TRAINING_LIBRARY_LANGUAGES.ZH_HK,
  TRAINING_LIBRARY_LANGUAGES.EN_US,
];

export const DEFAULT_TRAINING_LIBRARY_LANGUAGE = TRAINING_LIBRARY_LANGUAGES.ZH_HK;

export const TRAINING_LIBRARY_LANGUAGE_LABELS = {
  [TRAINING_LIBRARY_LANGUAGES.ZH_HK]: '繁體中文',
  [TRAINING_LIBRARY_LANGUAGES.EN_US]: 'English',
};

export function isValidTrainingLibraryLanguage(code) {
  return TRAINING_LIBRARY_LANGUAGE_CODES.includes(code);
}
