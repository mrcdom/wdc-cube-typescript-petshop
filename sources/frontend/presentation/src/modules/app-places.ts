/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The places an address can name: the application's declaration that the {@link RootPresenter} passes
 * to `setPlaces`. A place outside the list does not open by address.
 */
import type { Place } from 'wdc-cube';
import { AccountKeys } from './concrete/account/account.key';
import { ForgotPasswordKeys } from './concrete/account/forgot-password/forgot-password.key';
import { SignInKeys } from './concrete/account/sign-in/sign-in.key';
import { BreedsKeys } from './concrete/restricted/breeds/breeds.key';
import { CampaignsKeys } from './concrete/restricted/campaigns/campaigns.key';
import { CampaignEditorKeys } from './concrete/restricted/campaigns/editor/campaign-editor.key';
import { CashKeys } from './concrete/restricted/cash/cash.key';
import { CashClosingKeys } from './concrete/restricted/cash/closing/cash-closing.key';
import { CashWithdrawalKeys } from './concrete/restricted/cash/withdrawal/cash-withdrawal.key';
import { CustomersKeys } from './concrete/restricted/customers/customers.key';
import { CustomerDetailKeys } from './concrete/restricted/customers/detail/customer-detail.key';
import { CustomerDeleteKeys } from './concrete/restricted/customers/detail/delete/customer-delete.key';
import { CustomerPetKeys } from './concrete/restricted/customers/detail/pet/customer-pet.key';
import { CustomerListKeys } from './concrete/restricted/customers/list/customer-list.key';
import { CustomerNewKeys } from './concrete/restricted/customers/list/new/customer-new.key';
import { DashboardKeys } from './concrete/restricted/dashboard/dashboard.key';
import { PetDetailKeys } from './concrete/restricted/pets/detail/pet-detail.key';
import { PetListKeys } from './concrete/restricted/pets/list/pet-list.key';
import { PetsKeys } from './concrete/restricted/pets/pets.key';
import { PosPaymentKeys } from './concrete/restricted/pos/payment/pos-payment.key';
import { PosKeys } from './concrete/restricted/pos/pos.key';
import { PosReceiptKeys } from './concrete/restricted/pos/receipt/pos-receipt.key';
import { ProductCategoriesKeys } from './concrete/restricted/products/categories/product-categories.key';
import { ProductDetailKeys } from './concrete/restricted/products/detail/product-detail.key';
import { ProductImportKeys } from './concrete/restricted/products/list/import/product-import.key';
import { ProductListKeys } from './concrete/restricted/products/list/product-list.key';
import { ProductsKeys } from './concrete/restricted/products/products.key';
import { ReportsKeys } from './concrete/restricted/reports/reports.key';
import { RestrictedKeys } from './concrete/restricted/restricted.key';
import { SaleDetailKeys } from './concrete/restricted/sales/detail/sale-detail.key';
import { SalesKeys } from './concrete/restricted/sales/sales.key';
import { ScheduleNewKeys } from './concrete/restricted/schedule/new/schedule-new.key';
import { ScheduleKeys } from './concrete/restricted/schedule/schedule.key';
import { ScheduleVisitKeys } from './concrete/restricted/schedule/visit/schedule-visit.key';
import { ServiceNewKeys } from './concrete/restricted/services/new/service-new.key';
import { ServicesKeys } from './concrete/restricted/services/services.key';
import { SettingsKeys } from './concrete/restricted/settings/settings.key';
import { SettingsUserKeys } from './concrete/restricted/settings/user/settings-user.key';
import { StockCountKeys } from './concrete/restricted/stock/count/stock-count.key';
import { StockMovementKeys } from './concrete/restricted/stock/movement/stock-movement.key';
import { StockKeys } from './concrete/restricted/stock/stock.key';
import { SupplierOrderKeys } from './concrete/restricted/suppliers/detail/order/supplier-order.key';
import { SupplierDetailKeys } from './concrete/restricted/suppliers/detail/supplier-detail.key';
import { SupplierListKeys } from './concrete/restricted/suppliers/list/supplier-list.key';
import { SuppliersKeys } from './concrete/restricted/suppliers/suppliers.key';

/**
 * The application's places. A function (not a constant): read in the root's constructor, when all the keys
 * modules have loaded.
 */
export function appPlaces(): Place[] {
  return [
    AccountKeys.place,
    SignInKeys.place,
    ForgotPasswordKeys.place,
    RestrictedKeys.place,
    DashboardKeys.place,
    ScheduleKeys.place,
    ScheduleNewKeys.place,
    ScheduleVisitKeys.place,
    CustomersKeys.place,
    CustomerListKeys.place,
    CustomerNewKeys.place,
    CustomerDetailKeys.place,
    CustomerPetKeys.place,
    CustomerDeleteKeys.place,
    PetsKeys.place,
    PetListKeys.place,
    PetDetailKeys.place,
    ServicesKeys.place,
    ServiceNewKeys.place,
    ProductsKeys.place,
    ProductListKeys.place,
    ProductImportKeys.place,
    ProductDetailKeys.place,
    ProductCategoriesKeys.place,
    StockKeys.place,
    StockMovementKeys.place,
    StockCountKeys.place,
    PosKeys.place,
    PosPaymentKeys.place,
    PosReceiptKeys.place,
    SalesKeys.place,
    SaleDetailKeys.place,
    CashKeys.place,
    CashClosingKeys.place,
    CashWithdrawalKeys.place,
    SuppliersKeys.place,
    SupplierListKeys.place,
    SupplierDetailKeys.place,
    SupplierOrderKeys.place,
    CampaignsKeys.place,
    CampaignEditorKeys.place,
    ReportsKeys.place,
    BreedsKeys.place,
    SettingsKeys.place,
    SettingsUserKeys.place,
  ];
}
