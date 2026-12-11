/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reading amounts typed in reais (POS, payment, cash register). The field with a money mask
 * delivers `1234.56`; what is typed by hand may come as `1.234,56` or `R$ 12,5`.
 */

/** Cents of the text, or `undefined` if it is not an amount. Negatives are not accepted. */
export function parseMoneyText(text: string | null | undefined): number | undefined {
  const clean = (text ?? '').replace(/[^\d.,]/g, '');
  if (!/\d/.test(clean)) return undefined;
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  if (!/^\d*(\.\d*)?$/.test(normalized)) return undefined;
  const value = Number(normalized);
  return Number.isFinite(value) ? Math.round(value * 100) : undefined;
}

/** Cents as the field with a money mask expects them (`1234.56`); zero becomes empty. */
export function moneyFieldText(cents: number | undefined): string {
  return cents ? (cents / 100).toFixed(2) : '';
}
