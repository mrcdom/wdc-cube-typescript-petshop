/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O que se declara de cada coleção para o mapeamento SQL (ver `tables.ts`).
 */

/** O mapeamento declarado de uma coleção. */
export interface CollectionDef {
  /** Campos da coleção, na ordem do contrato: `campo:tipo` (`?` = opcional); a chave primeiro. */
  readonly fields: readonly string[];
  /** A chave: `id`, salvo no estoque (produto × unidade). */
  readonly keys?: readonly string[];
  /**
   * Como os critérios da coleção (`XxxCriteria` do núcleo) chegam às colunas: o nome do critério → o campo do
   * registro (a coluna dele). `anyItem:<campo>` = algum item da lista `jsonb` atende (`usuarios.unitId`: `unitIds`
   * contém a unidade). `situation:` = a situação do tutor (`customer-situation.ts`). Texto traduzível compara no idioma do contexto (ver `repository.ts`).
   */
  readonly criteria: Readonly<Record<string, string>>;
}
