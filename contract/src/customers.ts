/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/tutores` e `/cep`: movidos para `petshop-api` (assunto `customers`). Reexportados aqui enquanto houver
 * assunto não convertido. O histórico fecha o tipo com as linhas da agenda e das vendas.
 */
import type { CustomerHistory as ApiCustomerHistory } from 'petshop-api';
import type { SaleSummary } from './sales';
import type { VisitRow } from './schedule';

export type { CepAddress, CustomerFields, CustomerRow, CustomerSituation } from 'petshop-api';

/** Histórico do tutor (`/tutores/:id/historico`): atendimentos e compras, mais recentes primeiro. */
export type CustomerHistory = ApiCustomerHistory<VisitRow, SaleSummary>;
