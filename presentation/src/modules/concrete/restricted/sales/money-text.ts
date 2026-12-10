/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leitura de valores em reais digitados (PDV, pagamento, caixa). O campo com máscara de dinheiro
 * entrega `1234.56`; o digitado à mão pode vir como `1.234,56` ou `R$ 12,5`.
 */

/** Centavos do texto, ou `undefined` se não é um valor. Negativos não são aceitos. */
export function parseMoneyText(text: string | null | undefined): number | undefined {
  const clean = (text ?? '').replace(/[^\d.,]/g, '');
  if (!/\d/.test(clean)) return undefined;
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  if (!/^\d*(\.\d*)?$/.test(normalized)) return undefined;
  const value = Number(normalized);
  return Number.isFinite(value) ? Math.round(value * 100) : undefined;
}

/** Centavos como o campo com máscara de dinheiro espera (`1234.56`); zero vira vazio. */
export function moneyFieldText(cents: number | undefined): string {
  return cents ? (cents / 100).toFixed(2) : '';
}
