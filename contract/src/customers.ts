/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recursos `/tutores` e `/cep`: a linha do tutor, o histórico, o endereço de um CEP e os campos do
 * cadastro.
 */
import type { Customer } from './model';
import type { SaleSummary } from './sales';
import type { VisitRow } from './schedule';

/** Situação do tutor, como a API a calcula (ativo nos últimos meses, inativo, devedor). */
export type CustomerSituation = 'ativo' | 'inativo' | 'devedor';

/** Linha de tutor da API: o cadastro com a contagem de pets, a situação e a unidade. */
export type CustomerRow = Customer & { petCount: number; situation: CustomerSituation; unitName: string };

/** Histórico do tutor (`/tutores/:id/historico`): atendimentos e compras, mais recentes primeiro. */
export interface CustomerHistory {
  visits: VisitRow[];
  sales: SaleSummary[];
}

/** Endereço de um CEP. */
export interface CepAddress {
  cep: string;
  street: string;
  district: string;
  city: string;
  state: string;
  /** Unidade da rede na cidade. */
  unitId: number;
}

/** Campos do cadastro (inclusão e alteração). */
export interface CustomerFields {
  name: string;
  cpf: string;
  phones: string[];
  email: string;
  cep: string;
  address: string;
  referredBy: number | null;
  marketing: boolean;
  unitId?: number;
}
