export const HOST_LANGUAGES = [
  { name: "Hindi", code: "hi" },
  { name: "English", code: "en" },
  { name: "Telugu", code: "te" },
  { name: "Tamil", code: "ta" },
  { name: "Kannada", code: "kn" },
  { name: "Malayalam", code: "ml" },
  { name: "Punjabi", code: "pa" },
  { name: "Odia", code: "od" },
  { name: "Gujarati", code: "gu" },
  { name: "Bangla", code: "bn" },
];

export function parseLanguageList(value?: string): string[] {
  if (!value) return [];
  return value
    .split(/[,/|]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function joinLanguageList(names: string[]): string {
  return names.join(", ");
}
