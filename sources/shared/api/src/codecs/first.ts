/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Internal helper of the parameter codecs: the query's first value (a repeated name keeps the first).
 */

/** The first text, or `undefined` if absent or empty (empty counts as absent). */
export function firstText(texts: readonly string[]): string | undefined {
  const first = texts[0];
  return first === undefined || first === '' ? undefined : first;
}
