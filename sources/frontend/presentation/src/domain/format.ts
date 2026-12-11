/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Formatting for display, common to the screens (rule 13: what another view would write the same way moves up to the
 * presentation). The scope carries the raw number and the text (a getter over the raw one).
 */

import { I18n, t } from '../i18n/i18n';

/** Cents as currency, written the language's way ("R$ 1.234,50"). */
export function formatMoney(cents: number): string {
  return I18n.INSTANCE.money(cents);
}

/** ISO date (`YYYY-MM-DD`, or the start of a date and time) written the language's way (`DD/MM/YYYY` in pt-BR). */
export function formatDate(iso: string | null | undefined): string {
  return I18n.INSTANCE.date(iso);
}

/** ISO date and time (`YYYY-MM-DDTHH:MM`) as `DD/MM/YYYY HH:MM`. */
export function formatDateTime(iso: string | null | undefined): string {
  const time = iso ? /T(\d{2}:\d{2})/.exec(iso) : null;
  return time ? `${formatDate(iso)} ${time[1]}` : formatDate(iso);
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** ISO date (`YYYY-MM-DD`) of the LOCAL day of an instant (the "today" comes from the `Clock`, in `infra`). */
export function localIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Local ISO date and time (`YYYY-MM-DDTHH:MM`) of an instant, in the format of the API's dates. */
export function localIsoMinute(date: Date): string {
  return `${localIsoDate(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

const digits = (text: string) => text.replace(/\D/g, '');

/** CPF with punctuation, if it has 11 digits. */
export function formatCpf(cpf: string): string {
  const d = digits(cpf);
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : cpf;
}

/** CNPJ with punctuation, if it has 14 digits. */
export function formatCnpj(cnpj: string): string {
  const d = digits(cnpj);
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : cnpj;
}

/** CEP with a hyphen, if it has 8 digits. */
export function formatCep(cep: string): string {
  const d = digits(cep);
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : cep;
}

/** Phone with area code: `(11) 91234-5678` or `(11) 1234-5678`. */
export function formatPhone(phone: string): string {
  const d = digits(phone);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return phone;
}

/** Age of someone born on `birth` (ISO) at the date `today` (ISO): "3 anos", "5 meses", "12 dias". */
export function formatAge(birth: string | null | undefined, today: string): string {
  if (!birth) return '';
  const [y1, m1, d1] = birth.slice(0, 10).split('-').map(Number) as [number, number, number];
  const [y2, m2, d2] = today.slice(0, 10).split('-').map(Number) as [number, number, number];
  const months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  if (months < 0) return '';
  if (months >= 12) {
    const years = Math.floor(months / 12);
    return t('format.years', { count: years });
  }
  if (months >= 1) return t('format.months', { count: months });
  const days = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
  return t('format.days', { count: days });
}

/**
 * Readable summary of parameters (`Data: 04/12/2026 · Visão: semana`), without the empty ones. Used by the
 * phase 0 skeletons to show the state that came from the address.
 */
export function describeParams(entries: readonly (readonly [string, unknown])[]): string {
  const parts: string[] = [];
  for (const [label, value] of entries) {
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) continue;
    let text: string;
    if (Array.isArray(value)) text = value.map((item) => describeValue(item)).join(', ');
    else text = describeValue(value);
    parts.push(`${label}: ${text}`);
  }
  return parts.join(' · ');
}

function describeValue(value: unknown): string {
  if (typeof value === 'boolean') return t(value ? 'common.yes' : 'common.no');
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return formatDateTime(value);
  if (typeof value === 'object' && value !== null) {
    if ('field' in value && 'desc' in value) return `${String(value.field)} ${value.desc ? '↓' : '↑'}`;
    if ('min' in value && 'max' in value) return t('format.range', { min: String(value.min), max: String(value.max) });
  }
  return String(value);
}
