// Supabase's dashboard has stored the Display name under each of these keys over time.
const NAME_KEYS = ["display_name", "full_name", "name"] as const;

/** The name to show for a person: their display name from Supabase, or their email. Matches the backend. */
export function shownName(metadata: Record<string, unknown> | undefined, email: string): string {
  for (const key of NAME_KEYS) {
    const value = metadata?.[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return email;
}

function firstLetter(word: string) {
  return Array.from(word)[0] ?? "";
}

/** The first letters of the first and last words, or one letter for a single word or an email. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const first = firstLetter(words[0]);
  const last = words.length > 1 && !name.includes("@") ? firstLetter(words[words.length - 1]) : "";
  return (first + last).toLocaleUpperCase();
}
