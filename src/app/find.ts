/** A part of a guide: the name of the guide, its title, the id and text of the heading, and what is below it. */
export type Part = [guide: string, title: string, id: string, heading: string, text: string];
export type Hit = { guide: string; id: string; title: string; heading: string; around: { text: string; isHit: boolean }[] };

const plain = (text: string): string => text.toLowerCase();

/** The parts that have every word, or a word that begins like it. The best ones come first. */
export function find(parts: Part[], wanted: string, most = 12): Hit[] {
  const words = plain(wanted).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const found: { score: number; part: Part }[] = [];
  for (const part of parts) {
    const [title, heading, text] = [plain(part[1]), plain(part[3]), plain(part[4])];
    let score = 0;
    for (const word of words) {
      // Longer words and headings say more about what a part is about.
      const here = 12 * at(heading, word) + 6 * at(title, word) + Math.min(at(text, word, true), 6);
      if (!here) {
        score = 0;
        break;
      }
      score += here;
    }
    if (score) found.push({ score: score + (part[2] ? 0 : 3 * words.reduce((sum, word) => sum + 4 * at(title, word), 1)), part });
  }
  found.sort((a, b) => b.score - a.score);
  return found.slice(0, most).map(({ part }) => ({ guide: part[0], title: part[1], id: part[2], heading: part[3], around: around(part[4], words) }));
}

/** How often a text has words that begin like this: 2 for a whole word, 1 for its beginning. */
function at(text: string, word: string, all = false): number {
  let sum = 0;
  for (let i = text.indexOf(word); i >= 0; i = text.indexOf(word, i + word.length)) {
    if (i && /[\p{L}\p{N}]/u.test(text[i - 1]!) && /[\p{L}\p{N}]/u.test(word[0]!)) continue;
    sum += /[\p{L}\p{N}]/u.test(text[i + word.length] ?? ' ') ? 1 : 2;
    if (!all) break;
  }
  return sum;
}

/** The text around the longest word that was found, with all of the words marked where a word begins with them. */
function around(text: string, words: string[]): Hit['around'] {
  const safe = [...words].sort((a, b) => b.length - a.length).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const begins = (word: string) => (/^[\p{L}\p{N}]/u.test(word) ? `(?<![\\p{L}\\p{N}])${word}` : word);
  const first = Math.max(0, safe.map((word) => text.search(new RegExp(begins(word), 'iu'))).find((i) => i >= 0) ?? 0);
  let start = Math.max(0, first - 50);
  if (start) start = text.indexOf(' ', start) + 1;
  const piece = text.slice(start, start + 170);
  const parts = piece.split(new RegExp(`(${safe.map(begins).join('|')})`, 'giu')).map((part, i) => ({ text: part, isHit: i % 2 === 1 }));
  if (start) parts.unshift({ text: '… ', isHit: false });
  if (start + 170 < text.length) parts.push({ text: ' …', isHit: false });
  return parts.filter((part) => part.text);
}
