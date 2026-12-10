/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Critério sobre uma lista: casa se algum item atende.
 */
import type { Criterion } from 'wdc-framework-domain';
import { MemoryCriterionTranslator } from 'wdc-framework-memory';

/** O critério casa se algum item da lista atende (`unitIds` contém a unidade). */
export function anyItem<R, V>(list: (row: Readonly<R>) => readonly V[] | null | undefined) {
  return (criterion: Criterion<unknown, unknown>) => {
    const onItem = MemoryCriterionTranslator.translate((item: { value: V }) => item.value, criterion as Criterion<unknown, V>);
    return onItem && ((row: Readonly<R>) => (list(row) ?? []).some((value) => onItem({ value })));
  };
}
