/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O que vários recursos leem, sobre os repositórios (`ctx.data`): cache por versão, linhas com nomes juntados
 * (tutor, raça, profissional...) e a situação do tutor. Mesmos nomes e mesmos resultados de `shared.ts` (a versão
 * legada sobre `Store`), mas assíncronos e válidos em qualquer backend. As formas de linha (`XxxRow`) estão nos
 * tipos da API (`petshop-shared-api`).
 *
 * Textos traduzíveis (nomes de espécie, serviço, categoria...) saem no idioma do contexto de `data`.
 *
 * Cada assunto no seu arquivo; este índice só reexporta.
 */
export * from './memo';
export * from './user_name';
export * from './customer_rows';
export * from './pet_rows';
export * from './visit_row';
export * from './product_rows';
export * from './sale_rows';
