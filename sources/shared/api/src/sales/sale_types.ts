/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `sales` (resource `/sales`: list, export, POS draft, payment, receipt): the sale, the payment
 * methods, the query periods, the rows and details the API returns, what the POS sends and the errors common
 * to the subject's actions.
 */
import { type Page } from '../rest_types';
import { restError, RestErrors } from '../rest_error';

/** Payment methods (vocabulary shared by the POS and the sales filter). */
export const PAYMENT_METHODS = ['cash', 'pix', 'debit', 'credit', 'on_account'] as const;
/** Payment method. */
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Periods accepted in `period` (ending today). */
export const SALE_PERIODS = ['today', '7d', '30d', 'month', '90d', '6m'] as const;
/** Period of the sales query. */
export type SalePeriod = (typeof SALE_PERIODS)[number];

/** Status of a sale. */
export type SaleStatus = 'draft' | 'paid' | 'cancelled';

/** The sale statuses the list filters by. */
export const SALE_STATUSES = ['draft', 'paid', 'cancelled'] as const satisfies readonly SaleStatus[];

/** The sale list's (and export's) sortable fields. */
export const SALE_SORT_FIELDS = ['id', 'at', 'total', 'sellerName', 'customerName', 'unitName', 'itemCount', 'status'] as const;

/** Sale (the draft is the POS cart). */
export interface Sale {
  id: number;
  unitId: number;
  cashId: number | null;
  sellerId: number;
  customerId: number | null;
  status: SaleStatus;
  items: { kind: 'product' | 'service'; refId: number; quantity: number; price: number; discount: number }[];
  payments: { method: PaymentMethod; amount: number; installments: number }[];
  /** Cents. */
  total: number;
  at: string;
}

/** Sale item. */
export type SaleItem = Sale['items'][number];

/** Payment of a sale. */
export type SalePayment = Sale['payments'][number];

/** Sale with names and item count (list row). */
export interface SaleSummary extends Omit<Sale, 'items'> {
  /** Name of the seller. */
  sellerName: string;
  /** Customer name, or empty. */
  customerName: string;
  /** Unit name. */
  unitName: string;
  /** Sum of the quantities. */
  itemCount: number;
  /** Methods used, without repetition. */
  methods: PaymentMethod[];
}

/** Item with the name and the subtotal. */
export interface SaleItemDetail extends SaleItem {
  /** Name of the product or service. */
  name: string;
  /** Price × quantity − discount, in cents. */
  subtotal: number;
}

/** Sale with the items. */
export interface SaleDetail extends SaleSummary {
  /** Items, with name and subtotal. */
  items: SaleItemDetail[];
}

/** Page of the sales list, with the sum of the paid ones of the whole query. */
export interface SalesPage extends Page<SaleSummary> {
  /** Total of the query's paid sales (all pages), in cents. */
  sum: number;
}

/** All the sales of the query, for export. */
export interface SalesExport {
  /** Sales (up to the API cap), in the requested order. */
  items: SaleSummary[];
  /** How many the query has (may exceed the cap). */
  total: number;
  /** Total of the paid ones, in cents. */
  sum: number;
}

/** What the POS sends for each item (the price comes from the catalog, on the server). */
export interface SaleItemInput {
  kind: SaleItem['kind'];
  refId: number;
  quantity: number;
  /** Discount in cents. */
  discount: number;
  /** Animal size, for the price of a new service; without it, the server keeps the price the item had. */
  size?: string | undefined;
}

/**
 * The subject's errors. The specific ones have a `reason`; field validation errors are the generic `RestErrors.Validation`.
 */
export const SaleErrors = {
  /** The sale does not exist or belongs to another user's unit. */
  NotFound: restError(404, 'not_found', 'sales.not_found', 'sale does not exist'),
  /** The given customer does not exist. */
  CustomerMissing: restError(422, 'validation', 'sales.customer_missing', 'customer does not exist'),
  /** Nonexistent or inactive product in an item. */
  ProductMissing: restError(422, 'validation', 'sales.product_missing', 'product does not exist or is inactive'),
  /** Nonexistent service in an item. */
  ServiceMissing: restError(422, 'validation', 'sales.service_missing', 'service does not exist'),
  /** Discount greater than the item's value. */
  DiscountTooHigh: restError(422, 'validation', 'sales.discount_too_high', 'discount greater than the item'),
  /** The sale is already cancelled. */
  AlreadyCancelled: restError(409, 'conflict', 'sales.already_cancelled', 'sale already cancelled'),
  /** Only the manager refunds a paid sale. */
  CancelManagerOnly: restError(403, 'forbidden', 'sales.cancel_manager_only', 'refund by a non-manager'),
  /** Only the draft can be changed. */
  DraftOnly: restError(409, 'conflict', 'sales.draft_only', 'changing a sale that is not a draft'),
  /** The sale is already closed (paid or cancelled). */
  AlreadyClosed: restError(409, 'conflict', 'sales.already_closed', 'paying a sale that is not a draft'),
  /** Sale without items. */
  NoItems: restError(422, 'validation', 'sales.no_items', 'paying a sale without items'),
  /** Installments only on credit. */
  InstallmentsCredit: restError(422, 'validation', 'sales.installments_credit', 'installments outside credit'),
  /** No payment. */
  PaymentRequired: restError(422, 'validation', 'sales.payment_required', 'no payment'),
  /** The sum of the payments does not match the total. */
  PaymentSum: restError(422, 'validation', 'sales.payment_sum', 'payments differ from the total'),
  /** Store credit without a customer on the sale. */
  CreditNeedsCustomer: restError(422, 'validation', 'sales.credit_needs_customer', 'store credit without a customer'),
  /** No open cash register in the unit today. */
  RegisterClosed: restError(409, 'conflict', 'sales.register_closed', 'no open cash register'),
  /** Insufficient stock of a product. */
  StockShort: restError(409, 'conflict', 'sales.stock_short', 'insufficient stock'),
  /** Invalid field: generic. */
  Invalid: RestErrors.Validation,
} as const;
