/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Text: normalization for search (accent- and case-insensitive, like the TDataGrid filters), Brazilian
 * documents (CPF, CNPJ, EAN-13) and an allow-list HTML sanitizer (the worker has no
 * DOM, so there is no DOMPurify here; the view sanitizes again when displaying).
 */

/** Text without accents, in lowercase and with single spaces. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * The punctuation, spaces and symbols in the order of the Portuguese collation (ICU root, `Intl.Collator('pt-BR',
 * { sensitivity: 'base', numeric: true })`): one class per primary weight, the characters of a class compare equal.
 */
// prettier-ignore
const PUNCTUATION_CLASSES = [
  '\t', '\n', '\r', '\u00a0 ', '_', '-', '–', '—', ',', ';', ':', '!', '?', '.', '·', "'‘’", '"', '«', '»', '(', ')', '[', ']', '{', '}', '§',
  '¶', '@', '*', '/', '\\', '&', '#', '%', '`', '^', '°', '©', '®', '+', '±', '÷', '×', '<', '=', '>', '¬', '|', '~', '¢', '$', '£', '¥', '€',
];

/** What each character becomes in a sort key (absent: itself). */
const SORT_MAP: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  // the punctuation classes, below the numbers and the letters (codes 1 to 55)
  PUNCTUATION_CLASSES.forEach((cls, i) => {
    for (const ch of cls) map.set(ch, String.fromCharCode(1 + i));
  });
  // the Latin letters: base letter, lowercase (A-Z, Latin-1, Latin Extended-A/B and Additional)
  for (const [first, last] of [
    [0x41, 0x5a],
    [0xc0, 0x24f],
    [0x1e00, 0x1eff],
  ] as const) {
    for (let cp = first; cp <= last; cp++) {
      const ch = String.fromCodePoint(cp);
      const base = ch
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      if (base.length === 1 && base !== ch) map.set(ch, base);
    }
  }
  // the letters the collation compares as others (and the expansions)
  // prettier-ignore
  const others: Record<string, string> = {
    ª: 'a', º: 'o', ø: 'o', Ø: 'o', ß: 'ss', ẞ: 'ss', æ: 'ae', Æ: 'ae', œ: 'oe', Œ: 'oe', ł: 'l', Ł: 'l', đ: 'd', Đ: 'd', ð: 'd', Ð: 'd',
    ĳ: 'ij', Ĳ: 'ij', ŀ: 'l', Ŀ: 'l', ſ: 's', ﬁ: 'fi', ﬂ: 'fl', '™': 'tm', '…': map.get('.')!.repeat(3),
  };
  for (const [ch, key] of Object.entries(others)) map.set(ch, key);
  // the combining marks: ignored
  for (let cp = 0x300; cp <= 0x36f; cp++) map.set(String.fromCharCode(cp), '');
  return map;
})();

/**
 * The sort key of a text: two texts' keys compare (by code point, as `COLLATE "C"` and JavaScript's `<` do) as the
 * texts compare in the Portuguese collation the lists sort by (`Intl.Collator('pt-BR', { sensitivity: 'base',
 * numeric: true })`): case and accents ignored, punctuation before the numbers and the numbers before the letters, a
 * run of digits by its value. Equal keys = texts the collation finds equal. The SQL backend stores it next to the
 * column (`name_sort`), the memory backend computes it.
 *
 * - Punctuation and spaces: one code below the digits per class of the collation (`PUNCTUATION_CLASSES`).
 * - Letters: the lowercase base letter (Latin), and the collation's expansions (`ß` → `ss`, `æ` → `ae`).
 * - A run of digits: its length (without leading zeros) as one character between the punctuation and the letters
 *   (`@` + length), then the significant digits: `9` < `10`, `007` = `7`.
 */
export function sortKey(text: string): string {
  let key = '';
  let digits = '';
  const number = () => {
    const significant = digits.replace(/^0+/, '');
    key += String.fromCharCode(0x40 + Math.min(significant.length, 32)) + significant;
    digits = '';
  };
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      digits += ch;
      continue;
    }
    if (digits) number();
    key += SORT_MAP.get(ch) ?? ch;
  }
  if (digits) number();
  return key;
}

/** Only the digits. */
export function onlyDigits(text: string): string {
  return text.replace(/\D/g, '');
}

/** The CPF with its two check digits, from the first 9 digits. */
export function cpfCheck(base: string): string {
  let digits = base;
  for (const start of [10, 11]) {
    let sum = 0;
    for (let i = 0; i < start - 1; i++) sum += Number(digits[i]) * (start - i);
    const rest = (sum * 10) % 11;
    digits += String(rest === 10 ? 0 : rest);
  }
  return digits;
}

/** Valid CPF (11 digits, not all the same, correct check digits). */
export function isValidCpf(cpf: string): boolean {
  const d = onlyDigits(cpf);
  return d.length === 11 && !/^(\d)\1{10}$/.test(d) && cpfCheck(d.slice(0, 9)) === d;
}

/** The CNPJ with its two check digits, from the first 12 digits. */
export function cnpjCheck(base: string): string {
  let digits = base;
  for (const weights of [
    [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
  ]) {
    let sum = 0;
    weights.forEach((weight, i) => (sum += Number(digits[i]) * weight));
    const rest = sum % 11;
    digits += String(rest < 2 ? 0 : 11 - rest);
  }
  return digits;
}

/** Valid CNPJ. */
export function isValidCnpj(cnpj: string): boolean {
  const d = onlyDigits(cnpj);
  return d.length === 14 && !/^(\d)\1{13}$/.test(d) && cnpjCheck(d.slice(0, 12)) === d;
}

/** The EAN-13 with its check digit, from the first 12 digits. */
export function eanCheck(base: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
  return base + String((10 - (sum % 10)) % 10);
}

/** Valid EAN-13. */
export function isValidEan(ean: string): boolean {
  return /^\d{13}$/.test(ean) && eanCheck(ean.slice(0, 12)) === ean;
}

/** Escapes text for HTML/SVG. */
export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'strike',
  'sub',
  'sup',
  'span',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'a',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr',
  'font',
  'mark',
]);
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'svg', 'math']);
const ALLOWED_ATTRS = new Set(['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'style', 'color', 'align', 'width', 'height', 'target']);

function safeUrl(value: string): boolean {
  const v = value.trim().toLowerCase();
  return /^(https?:|mailto:|#|\/|\.\/|data:image\/(png|jpeg|gif|webp);)/.test(v) || !/^[a-z][a-z0-9+.-]*:/.test(v);
}

function safeStyle(value: string): boolean {
  return !/expression|url\s*\(|javascript:|@import/i.test(value);
}

/**
 * Sanitizes HTML by allow list: removes tags not on the list (keeping the text), drops
 * `script`/`style`/... with their content, removes `on*` attributes, dangerous URLs and styles with `url()`.
 */
export function sanitizeHtml(html: string): string {
  let out = '';
  let dropDepth = 0;
  let dropTag = '';
  const re = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>|[^<]+|</g;
  for (const match of html.matchAll(re)) {
    const token = match[0];
    const tag = match[1]?.toLowerCase();
    if (token.startsWith('<!--')) continue;
    if (!tag) {
      if (dropDepth === 0) out += token === '<' ? '&lt;' : token.replace(/>/g, '&gt;');
      continue;
    }
    const closing = token.startsWith('</');
    if (dropDepth > 0) {
      if (tag === dropTag) dropDepth += closing ? -1 : token.endsWith('/>') ? 0 : 1;
      continue;
    }
    if (DROP_WITH_CONTENT.has(tag)) {
      if (!closing && !token.endsWith('/>')) {
        dropDepth = 1;
        dropTag = tag;
      }
      continue;
    }
    if (!ALLOWED_TAGS.has(tag)) continue;
    if (closing) {
      out += `</${tag}>`;
      continue;
    }
    let attrs = '';
    const attrRe = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    for (const attr of (match[2] ?? '').matchAll(attrRe)) {
      const name = attr[1]!.toLowerCase();
      const value = attr[2] ?? attr[3] ?? attr[4] ?? '';
      if (!ALLOWED_ATTRS.has(name)) continue;
      if ((name === 'href' || name === 'src') && !safeUrl(value)) continue;
      if (name === 'style' && !safeStyle(value)) continue;
      attrs += ` ${name}="${value.replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`;
    }
    out += `<${tag}${attrs}>`;
  }
  return out;
}
