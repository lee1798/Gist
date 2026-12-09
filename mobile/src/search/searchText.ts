export type Match = { paragraph: number; text: string };

const norm = (s: string) => s.toLowerCase();

/** Paragraphs that contain the query (not case sensitive). Empty queries return nothing. */
export function findMatches(paragraphs: string[], query: string): Match[] {
  const q = norm(query.trim());
  if (q.length < 2) return [];
  return paragraphs.map((text, paragraph) => ({ paragraph, text })).filter((m) => norm(m.text).includes(q));
}

/** Splits text into pieces so the matching parts can be styled. */
export function splitMatches(text: string, query: string): { text: string; match: boolean }[] {
  const q = norm(query.trim());
  if (!q) return [{ text, match: false }];
  const out: { text: string; match: boolean }[] = [];
  const lower = norm(text);
  let i = 0;
  while (i < text.length) {
    const at = lower.indexOf(q, i);
    if (at < 0) {
      out.push({ text: text.slice(i), match: false });
      break;
    }
    if (at > i) out.push({ text: text.slice(i, at), match: false });
    out.push({ text: text.slice(at, at + q.length), match: true });
    i = at + q.length;
  }
  return out;
}

export function filterByText<T>(items: T[], query: string, fields: (item: T) => string[]): T[] {
  const q = norm(query.trim());
  if (q.length < 1) return [];
  return items.filter((it) => fields(it).some((f) => norm(f).includes(q)));
}
