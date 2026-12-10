/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
/**
 * Chave do estoque: produto × unidade (um nível por produto em cada unidade). Na memória a tabela guarda pela chave
 * numérica `stockKey(productId, unitId)` (a do diário, compatível com o de antes); no SQL, chave primária composta.
 */
export interface StockLevelKey {
  productId: number;
  unitId: number;
}
