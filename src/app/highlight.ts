/** Makes text safe to put into a page. */
export function escape(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const WORDS = {
  sql: `ADD ALL ALTER AND APPROX AS ASC ASK BEGIN BY CACHE CANCEL CASE CLUSTERS COLUMN COMMIT COMPONENTS CONFLICT CREATE CROSS
    DEFAULT DELETE DESC DISTANCES DISTINCT DO DROP ELSE END EXCEPT EXISTS EXPLAIN FLATMAP FOR FROM FULL GROUP HAVING IF
    IN INDEX INNER INSERT INTERSECT INTO IS JOB JOBS JOIN KEY LEFT LIKE LIMIT MAP NEAR NOT NOTHING NULL OFFSET ON OR ORDER OVER
    PAGERANK PARTITION PRIMARY REDUCE RECORD RENAME RETURNING RIGHT ROLLBACK SAVE SEARCH SELECT SET SHOW SORT START TABLE TEXT
    THEN TITLE TO UNION UNIQUE UPDATE USING VALUES VECTOR WHEN WHERE WITH`,
  code: `app as async await const def for from function import in let mut new return use while with`,
};
const KNOWN = {
  sql: new Set(WORDS.sql.split(/\s+/)),
  code: new Set(WORDS.code.split(/\s+/)),
};

/** Colors words, texts and numbers. The languages of geethdb are close enough to each other for one set of rules. */
export function highlight(code: string, language: string): string {
  const isSql = language === 'sql';
  const known = isSql ? KNOWN.sql : ['js', 'ts', 'python', 'rust', 'json'].includes(language) ? KNOWN.code : null;
  if (!known) return escape(code);
  const comment = isSql ? '--[^\\n]*' : language === 'python' ? '#[^\\n]*' : '(?<![:\\w])\\/\\/[^\\n]*';
  const parts = new RegExp(`(${comment})|('(?:[^'\\n]|'')*'|"[^"\\n]*"|\`[^\`]*\`)|(\\b\\d[\\d_.]*\\b)|([$A-Za-z_]\\w*)`, 'g');
  let html = '';
  let end = 0;
  for (const match of code.matchAll(parts)) {
    const [text, note, quoted, number, word] = match;
    const kind = note ? 'note' : quoted ? 'text' : number ? 'number' : word && known.has(word) ? 'word' : '';
    html += escape(code.slice(end, match.index));
    html += kind ? `<span class="${kind}">${escape(text)}</span>` : escape(text);
    end = match.index + text.length;
  }
  return html + escape(code.slice(end));
}
