/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The store's sections: the shell's menu and who can enter each one (guard per section, `allowEntry`).
 */
import type { Place } from 'wdc-cube';
import { t } from '../../../i18n/i18n';
import type { Profile } from '../../../domain/index';
import { CampaignsKeys } from './campaigns/campaigns.key';
import { CashKeys } from './cash/cash.key';
import { CustomersKeys } from './customers/customers.key';
import { DashboardKeys } from './dashboard/dashboard.key';
import { BreedsKeys } from './breeds/breeds.key';
import { PetsKeys } from './pets/pets.key';
import { PosKeys } from './pos/pos.key';
import { ProductsKeys } from './products/products.key';
import { ReportsKeys } from './reports/reports.key';
import { SalesKeys } from './sales/sales.key';
import { ServicesKeys } from './services/services.key';
import { SettingsKeys } from './settings/settings.key';
import { StockKeys } from './stock/stock.key';
import { SuppliersKeys } from './suppliers/suppliers.key';
import { ScheduleKeys } from './schedule/schedule.key';

/** Section ids, in the menu's order. */
export const SECTION_IDS = [
  'dashboard',
  'schedule',
  'customers',
  'pets',
  'pos',
  'sales',
  'cash',
  'services',
  'products',
  'stock',
  'suppliers',
  'campaigns',
  'reports',
  'breeds',
  'settings',
] as const;

/** Store section. */
export type SectionId = (typeof SECTION_IDS)[number];

/** A section: label, icon, who enters and the entry place. */
export interface Section {
  /** Id. */
  id: SectionId;
  /** Label in the menu (in the current language). */
  readonly label: string;
  /** Icon name (the renderer draws it). */
  icon: string;
  /** Profiles that enter. */
  profiles: readonly Profile[];
  /** The section's place (the inner screens are under it). */
  place: Place;
}

/** The sections, in the menu's order (plan, section 1: profiles and what they access). */
const SECTION_LIST: readonly Omit<Section, 'label'>[] = [
  { id: 'dashboard', icon: 'dashboard', profiles: ['manager'], place: DashboardKeys.place },
  { id: 'schedule', icon: 'schedule', profiles: ['manager', 'receptionist', 'veterinarian', 'groomer'], place: ScheduleKeys.place },
  { id: 'customers', icon: 'customers', profiles: ['manager', 'receptionist', 'veterinarian'], place: CustomersKeys.place },
  { id: 'pets', icon: 'pets', profiles: ['manager', 'receptionist', 'veterinarian', 'groomer'], place: PetsKeys.place },
  { id: 'pos', icon: 'pos', profiles: ['manager', 'receptionist', 'cashier'], place: PosKeys.place },
  { id: 'sales', icon: 'sales', profiles: ['manager', 'receptionist', 'cashier'], place: SalesKeys.place },
  { id: 'cash', icon: 'cash', profiles: ['manager', 'cashier'], place: CashKeys.place },
  { id: 'services', icon: 'services', profiles: ['manager'], place: ServicesKeys.place },
  { id: 'products', icon: 'products', profiles: ['manager'], place: ProductsKeys.place },
  { id: 'stock', icon: 'stock', profiles: ['manager'], place: StockKeys.place },
  { id: 'suppliers', icon: 'suppliers', profiles: ['manager'], place: SuppliersKeys.place },
  { id: 'campaigns', icon: 'campaigns', profiles: ['manager'], place: CampaignsKeys.place },
  { id: 'reports', icon: 'reports', profiles: ['manager'], place: ReportsKeys.place },
  { id: 'breeds', icon: 'breeds', profiles: ['manager'], place: BreedsKeys.place },
  { id: 'settings', icon: 'settings', profiles: ['manager'], place: SettingsKeys.place },
];

export const SECTIONS: readonly Section[] = SECTION_LIST.map((section) => ({
  ...section,
  get label() {
    return t(`sections.${section.id}`);
  },
}));

/** The sections the profile enters, in the menu's order. */
export function sectionsFor(profile: Profile): Section[] {
  return SECTIONS.filter((section) => section.profiles.includes(profile));
}
