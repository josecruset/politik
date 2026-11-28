const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—', minus: '−' };
function decode(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (original, code) => {
    if (code[0] !== '#') return entities[code] ?? original;
    const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return value <= 0x10ffff ? String.fromCodePoint(value) : original;
  });
}
export function descendants(node, tag) {
  return node.children.flatMap(child => typeof child === 'string' ? [] : [...(child.tag === tag ? [child] : []), ...descendants(child, tag)]);
}
function text(node) {
  if (!node || typeof node === 'string') return node || '';
  if (['sup', 'small', 'script', 'style'].includes(node.tag) || /font-size\s*:\s*75%/.test(node.attrs.style || '') || /(?:^|\s)sr-only(?:\s|$)/.test(node.attrs.class || '')) return '';
  if (node.tag === 'br') return '\n';
  return node.children.map(text).join('');
}
export const clean = node => text(node).replace(/\s+/g, ' ').trim();

// Only the estimates table is parsed. Quoted attributes can themselves contain
// HTML fragments; a plain <...> regex would corrupt MediaWiki's data-mw attrs.
export function wikiTable(html, headingId) {
  const escaped = headingId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = html.search(new RegExp(`(?:^|\\s)id=["']${escaped}["']`));
  const start = html.indexOf('<table', heading);
  const nextHeading = heading < 0 ? -1 : html.slice(heading).search(/<h[2-6]\b/i);
  if (heading < 0 || start < 0 || (nextHeading >= 0 && start > heading + nextHeading)) throw new Error('Tabelle der Wahlabsichtsschätzungen fehlt');
  const root = { tag: 'root', attrs: {}, children: [] }, stack = [root];
  for (const match of html.slice(start).matchAll(/<!--[\s\S]*?-->|<\/?[A-Za-z][^\s/>]*(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+/g)) {
    const token = match[0];
    if (token.startsWith('<!--')) continue;
    if (!token.startsWith('<')) { stack.at(-1).children.push(decode(token)); continue; }
    const tag = token.match(/^<\/?([^\s/>]+)/)[1].toLowerCase();
    if (token.startsWith('</')) {
      const index = stack.findLastIndex(n => n.tag === tag);
      if (index > 0) stack.length = index;
      if (tag === 'table' && stack.length === 1) return root.children[0];
      continue;
    }
    const attrs = {};
    for (const a of token.slice(tag.length + 1, -1).matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    const node = { tag, attrs, children: [] }; stack.at(-1).children.push(node);
    if (!['br', 'img', 'hr', 'input', 'meta', 'link'].includes(tag) && !token.endsWith('/>')) stack.push(node);
  }
  throw new Error('Unvollständige Umfragetabelle');
}
export function tableGrid(table) {
  const rows = descendants(table, 'tr'), grid = [];
  for (let r = 0; r < rows.length; r++) {
    grid[r] ??= []; let column = 0;
    for (const cell of rows[r].children.filter(n => typeof n !== 'string' && ['td', 'th'].includes(n.tag))) {
      while (grid[r][column]) column++;
      const across = Number(cell.attrs.colspan || 1), down = Number(cell.attrs.rowspan || 1);
      if (!Number.isInteger(across) || !Number.isInteger(down) || across < 1 || down < 1 || across > 40 || down > 10) throw new Error('Ungültige Tabellenstruktur');
      for (let dr = 0; dr < down; dr++) for (let dc = 0; dc < across; dc++) { grid[r + dr] ??= []; grid[r + dr][column + dc] = cell; }
      column += across;
    }
  }
  return grid;
}
