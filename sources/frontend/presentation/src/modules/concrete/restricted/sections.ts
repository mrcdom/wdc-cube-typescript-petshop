/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Seções da loja: o menu da casca e quem pode entrar em cada uma (guarda por seção, `allowEntry`).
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

/** Ids das seções, na ordem do menu. */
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

/** Seção da loja. */
export type SectionId = (typeof SECTION_IDS)[number];

/** Uma seção: rótulo, ícone, quem entra e o place de entrada. */
export interface Section {
  /** Id. */
  id: SectionId;
  /** Rótulo no menu (no idioma atual). */
  readonly label: string;
  /** Nome do ícone (o renderer desenha). */
  icon: string;
  /** Perfis que entram. */
  profiles: readonly Profile[];
  /** O place da seção (as telas de dentro estão sob ele). */
  place: Place;
}

/** As seções, na ordem do menu (plano, seção 1: perfis e o que acessam). */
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

/** As seções em que o perfil entra, na ordem do menu. */
export function sectionsFor(profile: Profile): Section[] {
  return SECTIONS.filter((section) => section.profiles.includes(profile));
}
