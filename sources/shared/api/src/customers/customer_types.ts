/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `customers` (resources `/customers` and `/cep`): the customer, the list row, the history, the address of a CEP,
 * the registration fields and the errors common to the subject's actions.
 */
import { restError, RestErrors } from '../rest_error';
import type { SaleSummary } from '../sales/sale_types';
import type { VisitRow } from '../schedule/schedule_types';

/** Customer (pet owner). */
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
  /** Balance (store credit is negative), in cents. */
  balance: number;
  createdAt: string;
  unitId: number;
}

/** The customer's situations, as the API computes them (active in recent months, inactive, in debt). */
export const CUSTOMER_SITUATIONS = ['active', 'inactive', 'debtor'] as const;

/** The customer's situation, as the API computes it (active in recent months, inactive, in debt). */
export type CustomerSituation = (typeof CUSTOMER_SITUATIONS)[number];

/** The customer list's sortable fields. */
export const CUSTOMER_SORT_FIELDS = ['id', 'name', 'cpf', 'createdAt', 'balance', 'petCount', 'unitName', 'situation'] as const;

/** The API's customer row: the record with the pet count, the situation and the unit. */
export type CustomerRow = Customer & {
  petCount: number;
  situation: CustomerSituation;
  unitName: string;
};

/**
 * The facets of the customer list (`/customers/facets`), each counted under the other filters: the situations on
 * today, in the order of {@link CUSTOMER_SITUATIONS}, and every unit, in the order of their names (a count of 0 kept).
 */
export interface CustomerFacets {
  /** The customers every filter selects (the list's total). */
  total: number;
  situations: { situation: CustomerSituation; count: number }[];
  units: { id: number; name: string; count: number }[];
}

/**
 * The customer's history (`/customers/:id/history`): visits and purchases, most recent first (the rows of the
 * `schedule` and `sales` subjects).
 */
export interface CustomerHistory {
  visits: VisitRow[];
  sales: SaleSummary[];
}

/** Address of a CEP. */
export interface CepAddress {
  cep: string;
  street: string;
  district: string;
  city: string;
  state: string;
  /** The chain's unit in the city. */
  unitId: number;
}

/** Registration fields (creation and update). */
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
 * The subject's errors. The specific ones have a `reason`; field validation errors are the generic `RestErrors.Validation` (the
 * message says which field).
 */
export const CustomerErrors = {
  /** The customer does not exist. */
  NotFound: restError(404, 'not_found', 'customers.customer_not_found', 'customer does not exist'),
  /** The CPF already belongs to another customer. */
  CpfTaken: restError(409, 'conflict', 'customers.cpf_taken', 'CPF already registered'),
  /** The customer has visits or purchases and cannot be deleted. */
  InUse: restError(409, 'conflict', 'customers.customer_in_use', 'customer with visits or purchases'),
  /** CEP outside the known ranges. */
  CepNotFound: restError(404, 'not_found', 'customers.cep_not_found', 'unknown CEP'),
  /** Invalid field (name, CPF, phones, e-mail, CEP, referral, unit): generic. */
  Invalid: RestErrors.Validation,
} as const;
