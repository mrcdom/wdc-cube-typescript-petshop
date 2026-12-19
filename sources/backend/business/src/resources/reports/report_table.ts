/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The reports of `GET /reports/:name`, by name: chart-ready aggregates, computed on the server. The sums over the
 * large tables (sales and their items and payments, visits and their services) come from the analytics
 * (`PetshopRepo.analytics`: `saleTotalsByDay`, `salePaymentTotals`, `saleProductTotals`, `saleCategoryTotals`,
 * `topProductsByCategory`; `visitCountsByDay`, `visitServiceLines`, `visitedPetsByBreed` — over the index when the
 * search side holds the facts, SQL otherwise) and the stock's (`StockLevelRepository.totalsByProduct`); the small
 * lookups (units, services, names, the category tree) are projections. Each subject's reports in a file of its own:
 * the sales' (`sales_reports.ts`), the catalog's (`catalog_reports.ts`), the customers', pets' and visits'
 * (`care_reports.ts`).
 */
import { boughtTogether, catalogRevenue, stockValue, topProducts } from './catalog_reports';
import { petsBySpecies, petWeight, referrals, serviceRevenue, visitsByWeek } from './care_reports';
import type { ReportContext } from './report_mapping';
import { salesByMethod, salesBySeller, salesByState, salesByUnit } from './sales_reports';

/** The reports by name (the order of the list `GET /reports` answers). */
export const REPORTS: Record<string, (ctx: ReportContext) => Promise<unknown>> = {
  'sales-by-unit': salesByUnit,
  'sales-by-method': salesByMethod,
  'sales-by-seller': salesBySeller,
  states: salesByState,
  catalog: catalogRevenue,
  'top-products': topProducts,
  referrals,
  'stock-value': stockValue,
  'service-revenue': serviceRevenue,
  'pets-by-species': petsBySpecies,
  'visits-by-weekday': visitsByWeek,
  'bought-together': boughtTogether,
  weight: petWeight,
};
