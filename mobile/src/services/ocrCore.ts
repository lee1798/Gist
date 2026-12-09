/** Turns ML Kit text blocks into clean paragraphs. Pure, so it is unit tested. */
export type OcrBlock = { text: string };

export function blocksToParagraphs(blocks: OcrBlock[]): string[] {
  return blocks
    .map((b) =>
      b.text
        .replace(/(\w)-\s*\n\s*(\w)/g, '$1$2') // "har-\nbour" -> "harbour"
        .replace(/\s*\n\s*/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim(),
    )
    .filter((p) => /[A-Za-z]/.test(p) && p.length >= 3);
}
