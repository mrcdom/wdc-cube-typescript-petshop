/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Guardas de leitura dos parâmetros do endereço. O endereço é entrada de fora: qualquer um edita a
 * barra, e um link antigo traz valores que não valem mais (regra 10 da arquitetura). Cada leitura
 * devolve um valor utilizável; o lixo some do endereço na próxima escrita, porque as keys publicam
 * só o que leram.
 */
import { PAGE_SIZES, type PageSize, type SortTerm } from 'petshop-shared-api';

/** Maior página aceita no endereço. */
export const MAX_PAGE = 10_000;

/** Id positivo inteiro, ou `undefined`. */
export function readId(raw: string | undefined): number | undefined {
  if (raw === undefined || !/^\d{1,9}$/.test(raw)) return undefined;
  const id = Number(raw);
  return id > 0 ? id : undefined;
}

/** Página a partir de 1, com piso e teto; padrão 1. */
export function readPage(raw: string | undefined, max = MAX_PAGE): number {
  if (raw === undefined || !/^\d{1,6}$/.test(raw)) return 1;
  return Math.min(Math.max(Number(raw), 1), max);
}

/** Passo de assistente (1 a `max`); padrão 1. */
export function readStep(raw: string | undefined, max: number): number {
  return readPage(raw, max);
}

/** Linhas por página, entre as aceitas ({@link PAGE_SIZES}); padrão a primeira. */
export function readPageSize(raw: string | undefined): PageSize {
  const size = Number(raw);
  return (PAGE_SIZES as readonly number[]).includes(size) ? (size as PageSize) : PAGE_SIZES[0];
}

/** Texto livre aparado, com tamanho máximo; vazio vira `undefined`. */
export function readText(raw: string | undefined, max = 80): string | undefined {
  const text = raw?.trim().slice(0, max);
  return text ? text : undefined;
}

const CODE = /^[a-z0-9][a-z0-9_-]{0,31}$/;

/** Código curto (`[a-z0-9_-]`, até 32), ou `undefined`. Para vocabulário ainda aberto. */
export function readCode(raw: string | undefined): string | undefined {
  return raw !== undefined && CODE.test(raw) ? raw : undefined;
}

/** Lista de códigos separados por vírgula, sem repetidos, com teto. */
export function readCodes(raw: string | undefined, max = 12): string[] {
  if (!raw) return [];
  return [...new Set(raw.split(',').filter((code) => CODE.test(code)))].slice(0, max);
}

/** Lista de ids separados por vírgula, sem repetidos, com teto. */
export function readIds(raw: string | undefined, max = 20): number[] {
  if (!raw) return [];
  const ids = raw
    .split(',')
    .map((part) => readId(part))
    .filter((id): id is number => id !== undefined);
  return [...new Set(ids)].slice(0, max);
}

/** Escolha fechada: só os valores da lista; senão `undefined`. */
export function readChoice<T extends string>(raw: string | undefined, allowed: readonly T[]): T | undefined {
  return allowed.includes(raw as T) ? (raw as T) : undefined;
}

/** Data ISO (`AAAA-MM-DD`) válida, ou `undefined`. */
export function readIsoDate(raw: string | undefined): string | undefined {
  if (raw === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined;
  const date = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(raw) ? raw : undefined;
}

/** Data e hora ISO sem fuso (`AAAA-MM-DDTHH:MM`), ou `undefined`. */
export function readIsoDateTime(raw: string | undefined): string | undefined {
  if (raw === undefined || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return undefined;
  const [day, time] = raw.split('T') as [string, string];
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return readIsoDate(day) && hours < 24 && minutes < 60 ? raw : undefined;
}

/** Marca lógica: `1`/`true` liga; o resto (e a ausência) desliga. */
export function readFlag(raw: string | undefined): boolean {
  return raw === '1' || raw === 'true';
}

/** Faixa numérica. */
export interface NumberRange {
  /** Início. */
  min: number;
  /** Fim (maior ou igual ao início). */
  max: number;
}

/** Faixa `a..b` de números não negativos, ou `undefined`. */
export function readRange(raw: string | undefined): NumberRange | undefined {
  const match = raw === undefined ? null : /^(\d{1,7}(?:\.\d{1,2})?)\.\.(\d{1,7}(?:\.\d{1,2})?)$/.exec(raw);
  if (!match) return undefined;
  const min = Number(match[1]);
  const max = Number(match[2]);
  return min <= max ? { min, max } : undefined;
}

/** Escreve a faixa como `a..b`. */
export function writeRange(range: NumberRange | undefined): string | undefined {
  return range ? `${range.min}..${range.max}` : undefined;
}

/**
 * Ordenação `campo:asc,campo2:desc`. Com `allowed`, só os campos da lista (as colunas que a tabela
 * ordena de fato); sem ela, só a forma é conferida.
 */
export function readSort(raw: string | undefined, allowed?: readonly string[]): SortTerm[] {
  if (!raw) return [];
  const terms: SortTerm[] = [];
  for (const part of raw.split(',').slice(0, 4)) {
    const match = /^([a-zA-Z][a-zA-Z0-9]{0,31}):(asc|desc)$/.exec(part);
    if (!match) continue;
    const field = match[1]!;
    if (allowed && !allowed.includes(field)) continue;
    if (terms.some((term) => term.field === field)) continue;
    terms.push({ field, desc: match[2] === 'desc' });
  }
  return terms;
}

/** Escreve a ordenação; vazia vira `undefined` (fora do endereço). */
export function writeSort(terms: readonly SortTerm[]): string | undefined {
  return terms.length ? terms.map((term) => `${term.field}:${term.desc ? 'desc' : 'asc'}`).join(',') : undefined;
}

/** Escreve uma lista; vazia vira `undefined`. */
export function writeList(values: readonly (string | number)[]): string | undefined {
  return values.length ? values.join(',') : undefined;
}

/**
 * Destino guardado para depois do login (`next`): a forma de uma intenção do próprio aplicativo
 * (`/store/schedule?aga=...`), nunca um endereço de fora.
 */
export function readNext(raw: string | undefined): string | undefined {
  if (raw === undefined || raw.length > 2000) return undefined;
  return /^\/?[a-z0-9-]+(\/[a-z0-9-]+)*(\?[^#\s]*)?$/.test(raw) ? raw : undefined;
}
