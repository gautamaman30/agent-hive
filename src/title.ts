// Mirrored in ui/js/format.js (the dashboard has no build step); a test checks both agree.

const LABEL = /^(?:#{1,6}\s+)?(?:objective|task|goal)\s*:\s*/i;
// A sentence ends at . ! or ? followed by the end, or by whitespace and something that starts a new sentence.
const SENTENCE_END = /[.!?](?=\s*$|\s+[\p{Lu}\p{N}"'“‘(\[])/gu;
const TRAILING = /[\s.,;:\-–—(\[{/\\]+$/u;

function graphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), part => part.segment);
  }
  return Array.from(text);
}

/** A short single-line title for a run: the first sentence or line of its objective, at most `max` characters plus '…'. */
export function runTitle(objective: unknown, max = 70): string {
  const lines = String(objective ?? '').split(/\r\n|\r|\n/);
  let text = '';
  for (const line of lines) {
    text = line.replace(/\s+/g, ' ').trim().replace(LABEL, '').replace(/^#{1,6}\s+/, '').trim();
    if (text) break;
  }
  for (const match of text.matchAll(SENTENCE_END)) {
    const sentence = text.slice(0, match.index);
    // Skip list numbers and abbreviations such as "1." that are not a sentence on their own.
    if (/\s/.test(sentence.trim())) { text = match[0] === '.' ? sentence : sentence + match[0]; break; }
  }
  text = text.replace(TRAILING, '');
  const parts = graphemes(text);
  if (parts.length > max) {
    const head = parts.slice(0, max).join('');
    const space = head.lastIndexOf(' ');
    // Cut at the last word boundary; a single overlong word is cut at a grapheme boundary.
    text = (space > 0 ? head.slice(0, space) : graphemes(head).slice(0, max - 1).join('')).replace(TRAILING, '') + '…';
  }
  return text && text !== '…' ? text : 'Untitled run';
}
