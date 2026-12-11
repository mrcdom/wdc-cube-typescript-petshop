/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `range(error)` — a range of money: `min..max` in reais in the URL (`10..50`, `10.5..50.25`), `{ min, max }` in
 * cents in the field. Malformed or inverted: the given error (`catalog.priceRange`).
 */
import type { RestErrorDef } from '../rest_error';
import { ParamError, type ParamCodec } from '../rest_codec';
import { firstText } from './first';

/** A range of money, in cents. */
export interface MoneyRange {
  min: number;
  max: number;
}

export function range(error: RestErrorDef, key: string): ParamCodec<MoneyRange> {
  return {
    encode: (value) => `${value.min / 100}..${value.max / 100}`,
    decode(texts) {
      const raw = firstText(texts);
      if (raw === undefined) return undefined;
      const match = /^(\d{1,7}(?:\.\d{1,2})?)\.\.(\d{1,7}(?:\.\d{1,2})?)$/.exec(raw);
      if (!match || Number(match[1]) > Number(match[2])) throw new ParamError(error, key);
      return { min: Math.round(Number(match[1]) * 100), max: Math.round(Number(match[2]) * 100) };
    },
  };
}
