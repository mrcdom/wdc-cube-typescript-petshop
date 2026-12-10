/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Formatação para leitura, comum às telas (regra 13: o que outra view escreveria igual sobe para a
 * apresentação). O scope leva o número cru e o texto (getter sobre o cru).
 */

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Centavos como moeda ("R$ 1.234,50"). */
export function formatMoney(cents: number): string {
  return money.format(cents / 100);
}

/** Data ISO (`AAAA-MM-DD`, ou o começo de uma data e hora) como `DD/MM/AAAA`. */
export function formatDate(iso: string | null | undefined): string {
  const match = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

/** Data e hora ISO (`AAAA-MM-DDTHH:MM`) como `DD/MM/AAAA HH:MM`. */
export function formatDateTime(iso: string | null | undefined): string {
  const time = iso ? /T(\d{2}:\d{2})/.exec(iso) : null;
  return time ? `${formatDate(iso)} ${time[1]}` : formatDate(iso);
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Data ISO (`AAAA-MM-DD`) do dia LOCAL de um instante (o "hoje" vem do `Clock`, em `infra`). */
export function localIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Data e hora ISO locais (`AAAA-MM-DDTHH:MM`) de um instante, no formato das datas da API. */
export function localIsoMinute(date: Date): string {
  return `${localIsoDate(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

const digits = (text: string) => text.replace(/\D/g, '');

/** CPF com pontuação, se tiver 11 dígitos. */
export function formatCpf(cpf: string): string {
  const d = digits(cpf);
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : cpf;
}

/** CNPJ com pontuação, se tiver 14 dígitos. */
export function formatCnpj(cnpj: string): string {
  const d = digits(cnpj);
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : cnpj;
}

/** CEP com hífen, se tiver 8 dígitos. */
export function formatCep(cep: string): string {
  const d = digits(cep);
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : cep;
}

/** Telefone com DDD: `(11) 91234-5678` ou `(11) 1234-5678`. */
export function formatPhone(phone: string): string {
  const d = digits(phone);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return phone;
}

/** Idade de quem nasceu em `birth` (ISO) na data `today` (ISO): "3 anos", "5 meses", "12 dias". */
export function formatAge(birth: string | null | undefined, today: string): string {
  if (!birth) return '';
  const [y1, m1, d1] = birth.slice(0, 10).split('-').map(Number) as [number, number, number];
  const [y2, m2, d2] = today.slice(0, 10).split('-').map(Number) as [number, number, number];
  const months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  if (months < 0) return '';
  if (months >= 12) {
    const years = Math.floor(months / 12);
    return years === 1 ? '1 ano' : `${years} anos`;
  }
  if (months >= 1) return months === 1 ? '1 mês' : `${months} meses`;
  const days = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
  return days === 1 ? '1 dia' : `${days} dias`;
}

/**
 * Resumo legível de parâmetros (`Data: 04/12/2026 · Visão: semana`), sem os vazios. Usado pelos
 * esqueletos da fase 0 para mostrar o estado que veio do endereço.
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
  if (typeof value === 'boolean') return value ? 'sim' : 'não';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) return formatDateTime(value);
  if (typeof value === 'object' && value !== null) {
    if ('field' in value && 'desc' in value) return `${String(value.field)} ${value.desc ? '↓' : '↑'}`;
    if ('min' in value && 'max' in value) return `${String(value.min)} a ${String(value.max)}`;
  }
  return String(value);
}
