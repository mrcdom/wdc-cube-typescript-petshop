/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/tutores` e `/cep`: movidos para `petshop-api` (assunto `customers`). Reexportados aqui enquanto houver
 * assunto não convertido. O histórico fecha o tipo com as linhas da agenda e das vendas.
 */

export type { CepAddress, CustomerFields, CustomerRow, CustomerSituation } from 'petshop-api';

/** Histórico do tutor (`/tutores/:id/historico`): atendimentos e compras, mais recentes primeiro. */
export type { CustomerHistory } from 'petshop-api';
