/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Criterion over a list: matches if any item matches.
 */
import type { Criterion } from 'wdc-framework-domain';
import { MemoryCriterionTranslator } from 'wdc-framework-memory';

/** The criterion matches if any item of the list matches (`unitIds` contains the unit). */
export function anyItem<R, V>(list: (row: Readonly<R>) => readonly V[] | null | undefined) {
  return (criterion: Criterion<unknown, unknown>) => {
    const onItem = MemoryCriterionTranslator.translate((item: { value: V }) => item.value, criterion as Criterion<unknown, V>);
    return onItem && ((row: Readonly<R>) => (list(row) ?? []).some((value) => onItem({ value })));
  };
}
