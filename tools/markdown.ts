// Turns the Markdown that the guides use into HTML. It knows headings, paragraphs, lists, tables and code, and
// stops at what it does not know, so that nothing gets lost unnoticed.

import { escape, highlight } from '../src/app/highlight.ts';

export type Heading = { id: string; text: string; level: number };
export type Guide = { title: string; html: string; headings: Heading[] };

/** The name that GitHub gives a heading, so that links work here and there. */
function idOf(text: string, used: Map<string, number>): string {
  const id = text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
  const times = used.get(id) ?? 0;
  used.set(id, times + 1);
  return times ? `${id}-${times}` : id;
}

const plain = (text: string): string => text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '');

export function convert(source: string, link: (to: string) => string): Guide {
  const lines = source.replace(/\r/g, '').split('\n');
  const used = new Map<string, number>();
  const headings: Heading[] = [];
  let title = '';

  const inline = (text: string): string => {
    const codes: string[] = [];
    const without = text.replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(`<code>${escape(code)}</code>`) - 1}\u0000`);
    return escape(without)
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, name, to) => `<a href="${link(to)}">${name}</a>`)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(?<![\w*])\*([^*\s][^*]*)\*(?!\w)/g, '<em>$1</em>')
      .replace(/\u0000(\d+)\u0000/g, (_, n) => codes[Number(n)]!);
  };

  const cells = (row: string): string[] =>
    row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));

  const table = (rows: string[]): string => {
    const [head, , ...body] = rows.map(cells);
    const row = (all: string[], tag: string) => `<tr>${all.map((c) => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`;
    const top = head!.some(Boolean) ? `<thead>${row(head!, 'th')}</thead>` : '';
    return `<div class="wide"><table>${top}<tbody>${body.map((r) => row(r, 'td')).join('')}</tbody></table></div>`;
  };

  const blocks = (text: string[]): string => {
    let html = '';
    for (let i = 0; i < text.length; ) {
      const line = text[i]!;
      if (!line.trim()) {
        i++;
      } else if (line.startsWith('```')) {
        const end = text.indexOf('```', i + 1);
        if (end < 0) throw new Error(`no end of the code that begins with ${text[i + 1]}`);
        const code = text.slice(i + 1, end).join('\n');
        html += `<div class="code"><pre tabindex="0"><code>${highlight(code, line.slice(3).trim())}</code></pre><button type="button">Copy</button></div>`;
        i = end + 1;
      } else if (/^#{1,4} /.test(line)) {
        const level = line.indexOf(' ');
        const name = line.slice(level + 1).trim();
        if (level === 1) title = plain(name);
        else {
          const id = idOf(plain(name), used);
          if (level < 4) headings.push({ id, text: plain(name), level });
          html += `<h${level} id="${id}">${inline(name)}</h${level}>`;
        }
        if (level === 1) idOf(plain(name), used);
        i++;
      } else if (line.startsWith('|')) {
        const end = text.findIndex((l, n) => n > i && !l.startsWith('|'));
        const rows = text.slice(i, end < 0 ? undefined : end);
        html += table(rows);
        i += rows.length;
      } else if (/^(-|\d+\.) /.test(line)) {
        const isNumbered = /^\d/.test(line);
        const start = isNumbered ? /^\d+\. / : /^- /;
        const items: string[][] = [];
        while (i < text.length) {
          const mark = start.exec(text[i]!)?.[0];
          if (mark) items.push([text[i]!.slice(mark.length)]);
          else if (/^ {2,}\S/.test(text[i]!)) items.at(-1)!.push(text[i]!.replace(isNumbered ? /^ {2,3}/ : /^ {2}/, ''));
          else if (!text[i]!.trim() && /^ {2,}\S/.test(text[i + 1] ?? '')) items.at(-1)!.push('');
          else if (!text[i]!.trim() && start.test(text[i + 1] ?? '')) {} // a list with space between its points
          else break;
          i++;
        }
        const tag = isNumbered ? 'ol' : 'ul';
        const inner = items.map((item) => blocks(item).replace(/^<p>(.*?)<\/p>/s, '$1'));
        html += `<${tag}>${inner.map((item) => `<li>${item}</li>`).join('')}</${tag}>`;
      } else if (/^(>|!\[|<|---|\s{4})/.test(line)) {
        throw new Error(`this kind of Markdown is not known here: ${line}`);
      } else {
        let end = i + 1;
        while (end < text.length && text[end]!.trim() && !/^(```|#{1,4} |\||- |\d+\. )/.test(text[end]!)) end++;
        html += `<p>${inline(text.slice(i, end).map((l) => l.trim()).join('\n'))}</p>`;
        i = end;
      }
    }
    return html;
  };
  const html = blocks(lines);
  if (!title) throw new Error('a guide needs a title');
  return { title, html, headings };
}

/** The text of a guide in parts, one for each heading, for the search. */
export function partsOf(guide: Guide): { id: string; heading: string; text: string }[] {
  const parts: { id: string; heading: string; text: string }[] = [];
  let [id, heading, start] = ['', '', 0];
  const add = (end: number) => {
    const html = guide.html.slice(start, end).replace(/<button.*?<\/button>/g, '');
    const text = html.replace(/<\/(p|li|td|th|tr|pre|h4)>/g, ' ').replace(/<[^>]+>/g, '');
    const names: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"' };
    parts.push({ id, heading, text: text.replace(/&(amp|lt|gt|quot);/g, (_, name) => names[name]!).replace(/\s+/g, ' ').trim() });
  };
  for (const match of guide.html.matchAll(/<h[23] id="([^"]+)">.*?<\/h[23]>/g)) {
    add(match.index);
    id = match[1]!;
    heading = guide.headings.find((one) => one.id === id)!.text;
    start = match.index + match[0].length;
  }
  add(guide.html.length);
  return parts.filter((part) => part.heading || part.text);
}
