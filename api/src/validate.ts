/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leitura validada de campos do corpo. Cada leitor lança 422 (`validacao`) com uma mensagem em
 * português que nomeia o campo; `undefined` só quando o campo é opcional e não veio.
 */
import { invalid } from './http';

type Body = Record<string, unknown>;

interface Opts {
  /** Obrigatório (padrão: sim). */
  required?: boolean;
  /** Nome do campo para a mensagem. */
  label?: string;
}

const labelOf = (field: string, opts?: Opts) => opts?.label ?? field;

function missing(body: Body, field: string): boolean {
  return body[field] === undefined || body[field] === null;
}

/** Texto aparado. */
export function str(body: Body, field: string, opts: Opts & { min?: number; max?: number; pattern?: RegExp; required: false }): string | undefined;
export function str(body: Body, field: string, opts?: Opts & { min?: number; max?: number; pattern?: RegExp }): string;
export function str(body: Body, field: string, opts: Opts & { min?: number; max?: number; pattern?: RegExp } = {}): string | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid(`Informe ${labelOf(field, opts)}.`);
  }
  const value = body[field];
  if (typeof value !== 'string') throw invalid(`${labelOf(field, opts)} deve ser texto.`);
  const text = value.trim();
  if (opts.required !== false && !text && (opts.min ?? 1) > 0) throw invalid(`Informe ${labelOf(field, opts)}.`);
  if (opts.min !== undefined && text.length < opts.min) throw invalid(`${labelOf(field, opts)} deve ter ao menos ${opts.min} caracteres.`);
  if (opts.max !== undefined && text.length > opts.max) throw invalid(`${labelOf(field, opts)} deve ter até ${opts.max} caracteres.`);
  if (opts.pattern && text && !opts.pattern.test(text)) throw invalid(`${labelOf(field, opts)} em formato inválido.`);
  return text;
}

/** Inteiro. */
export function int(body: Body, field: string, opts: Opts & { min?: number; max?: number; required: false }): number | undefined;
export function int(body: Body, field: string, opts?: Opts & { min?: number; max?: number }): number;
export function int(body: Body, field: string, opts: Opts & { min?: number; max?: number } = {}): number | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid(`Informe ${labelOf(field, opts)}.`);
  }
  const value = body[field];
  if (typeof value !== 'number' || !Number.isInteger(value)) throw invalid(`${labelOf(field, opts)} deve ser um número inteiro.`);
  if (opts.min !== undefined && value < opts.min) throw invalid(`${labelOf(field, opts)} deve ser ao menos ${opts.min}.`);
  if (opts.max !== undefined && value > opts.max) throw invalid(`${labelOf(field, opts)} deve ser no máximo ${opts.max}.`);
  return value;
}

/** Lógico. */
export function bool(body: Body, field: string, opts: Opts & { required: false }): boolean | undefined;
export function bool(body: Body, field: string, opts?: Opts): boolean;
export function bool(body: Body, field: string, opts: Opts = {}): boolean | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid(`Informe ${labelOf(field, opts)}.`);
  }
  if (typeof body[field] !== 'boolean') throw invalid(`${labelOf(field, opts)} deve ser verdadeiro ou falso.`);
  return body[field];
}

/** Escolha fechada. */
export function oneOf<T extends string>(body: Body, field: string, allowed: readonly T[], opts: Opts & { required: false }): T | undefined;
export function oneOf<T extends string>(body: Body, field: string, allowed: readonly T[], opts?: Opts): T;
export function oneOf<T extends string>(body: Body, field: string, allowed: readonly T[], opts: Opts = {}): T | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid(`Informe ${labelOf(field, opts)}.`);
  }
  if (!allowed.includes(body[field] as T)) throw invalid(`${labelOf(field, opts)} deve ser um de: ${allowed.join(', ')}.`);
  return body[field] as T;
}

/** Data ISO (`AAAA-MM-DD`), ou data e hora (`AAAA-MM-DDTHH:MM`) com `time`. */
export function isoDate(body: Body, field: string, opts: Opts & { time?: boolean; required: false }): string | undefined;
export function isoDate(body: Body, field: string, opts?: Opts & { time?: boolean }): string;
export function isoDate(body: Body, field: string, opts: Opts & { time?: boolean } = {}): string | undefined {
  const pattern = opts.time ? /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/ : /^\d{4}-\d{2}-\d{2}$/;
  const value = opts.required === false ? str(body, field, { ...opts, required: false }) : str(body, field, opts);
  if (value === undefined || value === '') {
    if (opts.required === false) return undefined;
    throw invalid(`Informe ${labelOf(field, opts)}.`);
  }
  if (!pattern.test(value) || Number.isNaN(Date.parse(opts.time ? `${value}:00Z` : `${value}T00:00:00Z`))) {
    throw invalid(`${labelOf(field, opts)} deve ser ${opts.time ? 'AAAA-MM-DDTHH:MM' : 'AAAA-MM-DD'}.`);
  }
  return value;
}

/** Lista de inteiros. */
export function ints(body: Body, field: string, opts: Opts & { min?: number; required: false }): number[] | undefined;
export function ints(body: Body, field: string, opts?: Opts & { min?: number }): number[];
export function ints(body: Body, field: string, opts: Opts & { min?: number } = {}): number[] | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid(`Informe ${labelOf(field, opts)}.`);
  }
  const value = body[field];
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'number' && Number.isInteger(v))) throw invalid(`${labelOf(field, opts)} deve ser uma lista de números.`);
  if (opts.min !== undefined && value.length < opts.min) throw invalid(`${labelOf(field, opts)}: escolha ao menos ${opts.min}.`);
  return value as number[];
}

/** Lista de textos. */
export function strs(body: Body, field: string, opts: Opts & { required: false }): string[] | undefined;
export function strs(body: Body, field: string, opts?: Opts): string[];
export function strs(body: Body, field: string, opts: Opts = {}): string[] | undefined {
  if (missing(body, field)) {
    if (opts.required === false) return undefined;
    throw invalid(`Informe ${labelOf(field, opts)}.`);
  }
  const value = body[field];
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) throw invalid(`${labelOf(field, opts)} deve ser uma lista de textos.`);
  return (value as string[]).map((v) => v.trim()).filter(Boolean);
}

/** Objeto (para listas de objetos, cada item é validado por quem chama). */
export function objects(body: Body, field: string, opts: Opts = {}): Body[] {
  const value = body[field];
  if (value === undefined && opts.required === false) return [];
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'object' && v !== null && !Array.isArray(v))) throw invalid(`${labelOf(field, opts)} deve ser uma lista de objetos.`);
  return value as Body[];
}
