/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */


/** Cor de uma diferença (sobra, falta ou nada). */
export function differenceClass(cents: number | null): string | undefined {
  if (cents === null || cents === 0) return undefined;
  return cents < 0 ? 'cash-minus' : 'cash-plus';
}
