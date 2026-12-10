/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Reaproveitamento de linhas por identidade (regra 16): a view liga-se ao OBJETO do scope; uma lista
 * que cria linhas novas a cada carga faz a view refazer todas, e a tela pisca. Cada tela passa o
 * construtor da linha, que reescreve TODOS os campos da linha reaproveitada.
 */

/** Para cada item, a linha de MESMA identidade que já está no scope (ou nenhuma), dada ao construtor. */
export function reuseRows<Row extends { identity?: unknown }, Item>(
  current: readonly Row[] | undefined,
  items: readonly Item[],
  keyOf: (item: Item) => unknown,
  build: (item: Item, reuse: Row | undefined) => Row,
): Row[] {
  const before = new Map<string, Row>();
  for (const row of current ?? []) before.set(String(row.identity), row);
  return items.map((item) => build(item, before.get(String(keyOf(item)))));
}
