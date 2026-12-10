/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Assunto `customers` (recursos `/tutores` e `/cep`): o tutor, a linha da lista, o histórico, o endereço de um CEP,
 * os campos do cadastro e os erros comuns às ações do assunto.
 */
import { restError, RestErrors } from "../rest_types";

/** Tutor (cliente). */
export interface Customer {
  id: number;
  name: string;
  cpf: string;
  phones: string[];
  email: string;
  cep: string;
  address: string;
  referredBy: number | null;
  marketing: boolean;
  /** Saldo (fiado negativo), em centavos. */
  balance: number;
  createdAt: string;
  unitId: number;
}

/** Situação do tutor, como a API a calcula (ativo nos últimos meses, inativo, devedor). */
export type CustomerSituation = "ativo" | "inativo" | "devedor";

/** Linha de tutor da API: o cadastro com a contagem de pets, a situação e a unidade. */
export type CustomerRow = Customer & {
  petCount: number;
  situation: CustomerSituation;
  unitName: string;
};

/**
 * Histórico do tutor (`/tutores/:id/historico`): atendimentos e compras, mais recentes primeiro. As linhas são dos
 * assuntos `schedule` (`VisitRow`) e `sales` (`SaleSummary`); enquanto não estão aqui, entram como parâmetros (o
 * contrato fecha o tipo).
 */
export interface CustomerHistory<Visit = unknown, Sale = unknown> {
  visits: Visit[];
  sales: Sale[];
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

/**
 * Erros do assunto. Os específicos têm `reason`; os de validação de campo são o genérico `RestErrors.Validation` (a
 * mensagem diz qual campo).
 */
export const CustomerErrors = {
  /** O tutor não existe. */
  NotFound: restError(
    404,
    "nao_encontrado",
    "customers.customer_not_found",
    "tutor inexistente",
  ),
  /** O CPF já é de outro tutor. */
  CpfTaken: restError(
    409,
    "conflito",
    "customers.cpf_taken",
    "CPF já cadastrado",
  ),
  /** O tutor tem atendimentos ou compras e não pode ser excluído. */
  InUse: restError(
    409,
    "conflito",
    "customers.customer_in_use",
    "tutor com atendimentos ou compras",
  ),
  /** CEP fora das faixas conhecidas. */
  CepNotFound: restError(
    404,
    "nao_encontrado",
    "customers.cep_not_found",
    "CEP desconhecido",
  ),
  /** Campo inválido (nome, CPF, telefones, e-mail, CEP, indicação, unidade): genérico. */
  Invalid: RestErrors.Validation,
} as const;
