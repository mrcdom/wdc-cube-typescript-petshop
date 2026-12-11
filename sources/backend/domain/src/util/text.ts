/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Texto: normalização para busca (sem acento e sem caixa, como os filtros do TDataGrid), documentos
 * brasileiros (CPF, CNPJ, EAN-13) e um sanitizador de HTML por lista de permissão (o worker não tem
 * DOM, então não há DOMPurify aqui; a view sanitiza de novo ao mostrar).
 */
import type { Rng } from './random';

/** Texto sem acentos, em minúsculas e com espaços simples. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Só os dígitos. */
export function onlyDigits(text: string): string {
  return text.replace(/\D/g, '');
}

function cpfCheck(base: string): string {
  let digits = base;
  for (const start of [10, 11]) {
    let sum = 0;
    for (let i = 0; i < start - 1; i++) sum += Number(digits[i]) * (start - i);
    const rest = (sum * 10) % 11;
    digits += String(rest === 10 ? 0 : rest);
  }
  return digits;
}

/** CPF válido (11 dígitos, sem todos iguais, dígitos verificadores certos). */
export function isValidCpf(cpf: string): boolean {
  const d = onlyDigits(cpf);
  return d.length === 11 && !/^(\d)\1{10}$/.test(d) && cpfCheck(d.slice(0, 9)) === d;
}

/** Gera um CPF válido (só dígitos). */
export function randomCpf(rng: Rng): string {
  for (;;) {
    const cpf = cpfCheck(rng.digits(9));
    if (isValidCpf(cpf)) return cpf;
  }
}

function cnpjCheck(base: string): string {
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

/** CNPJ válido. */
export function isValidCnpj(cnpj: string): boolean {
  const d = onlyDigits(cnpj);
  return d.length === 14 && !/^(\d)\1{13}$/.test(d) && cnpjCheck(d.slice(0, 12)) === d;
}

/** Gera um CNPJ válido (matriz `0001`). */
export function randomCnpj(rng: Rng): string {
  return cnpjCheck(`${rng.digits(8)}0001`);
}

/** Dígito verificador do EAN-13 para os 12 primeiros dígitos. */
function eanCheck(base: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
  return base + String((10 - (sum % 10)) % 10);
}

/** EAN-13 válido. */
export function isValidEan(ean: string): boolean {
  return /^\d{13}$/.test(ean) && eanCheck(ean.slice(0, 12)) === ean;
}

/** Gera um EAN-13 válido com o prefixo do Brasil (789). */
export function randomEan(rng: Rng): string {
  return eanCheck(`789${rng.digits(9)}`);
}

/** Escapa texto para HTML/SVG. */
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
 * Sanitiza HTML por lista de permissão: tira tags fora da lista (mantendo o texto), elimina
 * `script`/`style`/... com o conteúdo, tira atributos `on*`, URLs perigosas e estilos com `url()`.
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
