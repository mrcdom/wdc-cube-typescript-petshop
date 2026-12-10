/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Dados traduzíveis: os campos de texto de catálogo (nomes de produto, serviço, raça, categoria, campanha...) têm uma
 * coluna por idioma. A coluna do campo (`name`) é o inglês, o padrão; ao lado ficam as dos outros idiomas
 * (`name_pt`, `name_it`), opcionais.
 *
 * Os serviços não sabem disso: os repositórios (e, TEMPORÁRIO, a visão `ctx.db` das áreas não migradas) entregam o
 * campo já no idioma (a coluna do idioma, se tiver valor; senão a padrão) e sem as colunas extras. Quem grava pela
 * visão grava na coluna do idioma do pedido; num registro novo, o texto vale também para a padrão, para os outros
 * idiomas não o verem vazio.
 */
import type { Locale } from '../i18n/i18n';
import type { CollectionName } from './schema';

/** Os campos traduzíveis de cada coleção (texto, ou lista de textos); `lista[].campo` é o campo de cada item. */
export const TRANSLATABLE: Partial<Record<CollectionName, readonly string[]>> = {
  especies: ['name'],
  racas: ['name', 'group'],
  pets: ['coat', 'allergies'],
  vacinas: ['name'],
  prontuario: ['html'],
  servicos: ['name'],
  atendimentos: ['notes', 'events[].note'],
  categorias: ['name', 'attributes'],
  produtos: ['name', 'line'],
  campanhas: ['title', 'html'],
  caixas: ['movements[].note'],
};

/** O idioma das colunas padrão. */
export const DEFAULT_LOCALE: Locale = 'en-US';

/** Sufixo da coluna de cada idioma; o padrão não tem (é a própria coluna do campo). */
const SUFFIX: Record<Locale, string | undefined> = { 'en-US': undefined, 'pt-BR': 'pt', 'it-IT': 'it' };
const SUFFIXES = Object.values(SUFFIX).filter((s): s is string => !!s);

/** O nome da coluna de um campo num idioma. */
export function columnOf(field: string, locale: Locale): string {
  const suffix = SUFFIX[locale];
  return suffix ? `${field}_${suffix}` : field;
}

/** As colunas de tradução de um campo (`name_pt`, `name_it`). */
export type TranslationColumns<T, K extends keyof T & string> = { [P in K as `${P}_${'pt' | 'it'}`]?: T[P] };

/** Um registro com as colunas de tradução dos campos `K`. */
export type WithTranslations<T, K extends keyof T & string> = T & TranslationColumns<T, K>;

const filled = (value: unknown) => value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);

/** O valor de um campo de um registro guardado, no idioma (a coluna dele, se preenchida; senão a padrão). */
export function localizedValue(record: object, field: string, locale: Locale): unknown {
  const row = record as Record<string, unknown>;
  const own = row[columnOf(field, locale)];
  return filled(own) ? own : row[field];
}

/** Um campo traduzível: `name`, ou um campo dos itens de uma lista, `events[].note`. */
function parse(spec: string): { list?: string; field: string } {
  const match = /^(\w+)\[\]\.(\w+)$/.exec(spec);
  return match ? { list: match[1]!, field: match[2]! } : { field: spec };
}

function localizeFields(source: Record<string, unknown>, fields: readonly string[], locale: Locale): Record<string, unknown> {
  const out: Record<string, unknown> = { ...source };
  for (const field of fields) {
    const own = source[columnOf(field, locale)];
    if (filled(own)) out[field] = own;
    for (const suffix of SUFFIXES) delete out[`${field}_${suffix}`];
  }
  return out;
}

const same = (a: unknown, b: unknown) => (Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a) === JSON.stringify(b) : a === b);

function delocalizeFields(
  written: Record<string, unknown>,
  before: Record<string, unknown> | undefined,
  fields: readonly string[],
  locale: Locale,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...written };
  for (const field of fields) {
    // as colunas de tradução do guardado continuam (quem escreve pela visão nem as vê)
    if (before) {
      for (const suffix of SUFFIXES) {
        const column = `${field}_${suffix}`;
        if (column in before && !(column in written)) out[column] = before[column];
      }
    }
    if (!(field in written)) continue;
    // quem grava já mandou as colunas (texto gerado pela própria API nos três idiomas): vale como está
    if (SUFFIXES.some((suffix) => `${field}_${suffix}` in written)) continue;
    const column = columnOf(field, locale);
    if (!before) {
      if (column !== field) out[column] = written[field];
      continue;
    }
    const seen = filled(before[column]) ? before[column] : before[field];
    if (same(written[field], seen)) {
      out[field] = before[field];
    } else if (column !== field) {
      out[column] = written[field];
      out[field] = before[field];
    }
  }
  return out;
}

/** Agrupa os campos de uma coleção: os do registro e os de cada lista. */
function groups(name: CollectionName): { own: string[]; lists: Map<string, string[]> } | undefined {
  const specs = TRANSLATABLE[name];
  if (!specs) return undefined;
  const own: string[] = [];
  const lists = new Map<string, string[]>();
  for (const spec of specs) {
    const { list, field } = parse(spec);
    if (list) lists.set(list, [...(lists.get(list) ?? []), field]);
    else own.push(field);
  }
  return { own, lists };
}

/** O registro como o pedido o vê: cada campo no idioma (ou no padrão), sem as colunas de tradução. */
export function localize<T>(name: CollectionName, record: T, locale: Locale): T {
  const g = groups(name);
  if (!g) return record;
  const out = localizeFields(record as Record<string, unknown>, g.own, locale);
  for (const [list, fields] of g.lists) {
    const items = out[list];
    if (Array.isArray(items)) out[list] = items.map((item: Record<string, unknown>) => localizeFields(item, fields, locale));
  }
  return out as T;
}

/**
 * O registro a guardar, a partir do que o pedido escreveu (no idioma dele) e do guardado (`stored`, com as colunas).
 * Campo que o pedido não mudou fica como estava (não copia o texto de reserva para a coluna do idioma); campo
 * mudado vai para a coluna do idioma. Registro (ou item de lista) novo: o texto vai também para a coluna padrão.
 * Os itens de uma lista se casam pela posição.
 */
export function delocalize<T>(name: CollectionName, record: T, stored: T | undefined, locale: Locale): T {
  const g = groups(name);
  if (!g) return record;
  const before = stored as Record<string, unknown> | undefined;
  const out = delocalizeFields(record as Record<string, unknown>, before, g.own, locale);
  for (const [list, fields] of g.lists) {
    const items = out[list];
    const old = before?.[list];
    if (Array.isArray(items)) {
      out[list] = items.map((item: Record<string, unknown>, i: number) =>
        delocalizeFields(item, Array.isArray(old) ? (old[i] as Record<string, unknown> | undefined) : undefined, fields, locale),
      );
    }
  }
  return out as T;
}
