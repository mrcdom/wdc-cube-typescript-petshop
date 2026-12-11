/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { same, tx, type Text } from '../../repo/translated_text';

/** Measures and counts: the number follows each language's notation (`2,5 kg` → `2.5 kg`; `7 un.` → `7 ct` / `7 pz`). */
export function measure(pt: string): Text {
  const words: [RegExp, string, string][] = [
    [/^até /, 'up to ', 'fino a '],
    [/ un\.$/, ' ct', ' pz'],
    [/^nº /, 'No. ', 'n. '],
    [/ comprimidos?$/, ' tablets', ' compresse'],
    [/ cápsulas$/, ' capsules', ' capsule'],
  ];
  let en = pt.replace(/(\d),(\d)/g, '$1.$2');
  let it = pt;
  for (const [re, e, i] of words) {
    en = en.replace(re, e);
    it = it.replace(re, i);
  }
  if (pt === '1 comprimido') return tx('1 tablet', pt, '1 compressa');
  return tx(en, pt, it);
}
export const measures = (list: string[]): Text[] => list.map(measure);

/** S/M/L sizes (and clothing sizes). */
const SIZE: Record<string, Text> = {
  PP: tx('XS', 'PP', 'XS'),
  P: tx('S', 'P', 'S'),
  M: same('M'),
  G: tx('L', 'G', 'L'),
  GG: tx('XL', 'GG', 'XL'),
  'Kit 3': tx('3-Pack', 'Kit 3', 'Confezione da 3'),
  Kit: same('Kit'),
  Unidade: tx('Single', 'Unidade', 'Singolo'),
};
export const sizes = (list: string[]): Text[] => list.map((s) => SIZE[s] ?? measure(s));
