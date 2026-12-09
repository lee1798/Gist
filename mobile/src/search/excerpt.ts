/** Shortens a search hit to the words around the match, with … where text was cut. */
export function centerExcerpt(raw: string, query: string, radius = 70): string {
  const text = raw.replace(/\s+/g, ' ').trim();
  const q = query.trim().toLowerCase();
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (at < 0) return text.length > radius * 2 ? text.slice(0, radius * 2).trim() + '…' : text;
  if (text.length <= radius * 2 + q.length) return text;
  const start = Math.max(0, at - radius);
  const end = Math.min(text.length, at + q.length + radius);
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}
