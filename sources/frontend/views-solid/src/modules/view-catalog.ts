/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The view catalog: calls each module's `registerViews`. A scope with no registered view falls back to the
 * Slot's visible fallback ("Did not open") — it is the map of what is left to port.
 */
import { ViewFactory } from 'wdc-cube-solid';
import { registerViews as registerSharedViews } from '../components/shared/v-shared';
import { registerViews as registerAccountViews } from './account/v-account';
import { registerViews as registerCustomersViews } from './restricted/customers/v-customers';
import { registerViews as registerCashViews } from './restricted/cash/v-cash';
import { registerViews as registerPosViews } from './restricted/pos/v-pos';
import { registerViews as registerServicesViews } from './restricted/services/v-services';
import { registerViews as registerStockViews } from './restricted/stock/v-stock';
import { registerViews as registerProductsViews } from './restricted/products/v-products';
import { registerViews as registerScheduleViews } from './restricted/schedule/v-schedule';
import { registerViews as registerDashboardViews } from './restricted/dashboard/v-dashboard';
import { registerViews as registerReportsViews } from './restricted/reports/v-reports';
import { registerViews as registerBreedsViews } from './restricted/breeds/v-breeds';
import { registerViews as registerSettingsViews } from './restricted/settings/v-settings';
import { registerViews as registerCampaignsViews } from './restricted/campaigns/v-campaigns';
import { registerViews as registerCategoriesViews } from './restricted/products/v-product-categories';
import { registerViews as registerPetsViews } from './restricted/pets/v-pets';
import { registerViews as registerPetRecordViews } from './generic/pet-record/v-pet-record';
import { registerViews as registerSalesViews } from './restricted/sales/v-sales';
import { registerViews as registerSuppliersViews } from './restricted/suppliers/v-suppliers';
import { registerViews as registerTourViews } from './restricted/tour/v-tour';
import { registerViews as registerRestrictedViews } from './restricted/v-restricted';
import { registerViews as registerRootViews } from './v-root';

/** Registers all views (at startup, before drawing). */
export function registerAllViews(): void {
  const rv = ViewFactory.register;
  registerRootViews(rv);
  registerAccountViews(rv);
  registerRestrictedViews(rv);
  registerTourViews(rv);
  registerSharedViews(rv);
  registerCustomersViews(rv);
  registerPetsViews(rv);
  registerPetRecordViews(rv);
  registerSuppliersViews(rv);
  registerSalesViews(rv);
  registerPosViews(rv);
  registerCashViews(rv);
  registerServicesViews(rv);
  registerStockViews(rv);
  registerProductsViews(rv);
  registerScheduleViews(rv);
  registerDashboardViews(rv);
  registerReportsViews(rv);
  registerBreedsViews(rv);
  registerSettingsViews(rv);
  registerCampaignsViews(rv);
  registerCategoriesViews(rv);
}
