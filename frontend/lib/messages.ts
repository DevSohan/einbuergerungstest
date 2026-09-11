// Add a dictionary and locale preference to extend the interface to another language.
const en = {
  brand: 'Einbürgerung',
  tagline: 'A little practice. A new chapter.',
  dashboard: 'Overview',
  learn: 'Learn',
  exams: 'Practice exam',
  settings: 'Settings',
  loading: 'Getting things ready…',
  check: 'Check answer',
  next: 'Next question',
  previous: 'Previous question',
  translations: 'Show English translations',
  retry: 'Try again',
  empty: 'Nothing here yet',
  saved: 'Saved',
  saving: 'Saving…',
};
export type MessageKey = keyof typeof en;
export function t(key: MessageKey): string {
  return en[key];
}
