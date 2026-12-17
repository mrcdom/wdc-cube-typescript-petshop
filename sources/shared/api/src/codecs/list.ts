/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `list(item)` — a comma-separated list (`tags=a,b`), never an error; empty items are dropped. An empty list is not
 * sent, unless `{ empty: true }` (then it goes as an empty text).
 */
import type { ParamCodec } from '../rest_codec';
import { firstText } from './first';

/** How each item is read and written. */
export interface ListItem<T> {
  read(text: string): T;
  write(value: T): string;
}

/** The items as they are (text). */
export const asText: ListItem<string> = { read: (text) => text, write: (value) => value };

/** The items as numbers (`NaN` when not a number: the implementation finds nothing). */
export const asNumber: ListItem<number> = { read: Number, write: String };

export function list<T>(item: ListItem<T>, options: { empty?: boolean } = {}): ParamCodec<readonly T[]> {
  return {
    encode: (values) => (values.length || options.empty ? values.map(item.write).join(',') : undefined),
    decode(texts) {
      const raw = firstText(texts);
      return raw === undefined ? undefined : raw.split(',').filter(Boolean).map(item.read);
    },
  };
}
