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
  'painel',
  'agenda',
  'tutores',
  'pets',
  'pdv',
  'vendas',
  'caixa',
  'servicos',
  'produtos',
  'estoque',
  'fornecedores',
  'campanhas',
  'relatorios',
  'racas',
  'configuracoes',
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
  { id: 'painel', icon: 'painel', profiles: ['manager'], place: DashboardKeys.place },
  { id: 'agenda', icon: 'agenda', profiles: ['manager', 'receptionist', 'veterinarian', 'groomer'], place: ScheduleKeys.place },
  { id: 'tutores', icon: 'tutores', profiles: ['manager', 'receptionist', 'veterinarian'], place: CustomersKeys.place },
  { id: 'pets', icon: 'pets', profiles: ['manager', 'receptionist', 'veterinarian', 'groomer'], place: PetsKeys.place },
  { id: 'pdv', icon: 'pdv', profiles: ['manager', 'receptionist', 'cashier'], place: PosKeys.place },
  { id: 'vendas', icon: 'vendas', profiles: ['manager', 'receptionist', 'cashier'], place: SalesKeys.place },
  { id: 'caixa', icon: 'caixa', profiles: ['manager', 'cashier'], place: CashKeys.place },
  { id: 'servicos', icon: 'servicos', profiles: ['manager'], place: ServicesKeys.place },
  { id: 'produtos', icon: 'produtos', profiles: ['manager'], place: ProductsKeys.place },
  { id: 'estoque', icon: 'estoque', profiles: ['manager'], place: StockKeys.place },
  { id: 'fornecedores', icon: 'fornecedores', profiles: ['manager'], place: SuppliersKeys.place },
  { id: 'campanhas', icon: 'campanhas', profiles: ['manager'], place: CampaignsKeys.place },
  { id: 'relatorios', icon: 'relatorios', profiles: ['manager'], place: ReportsKeys.place },
  { id: 'racas', icon: 'racas', profiles: ['manager'], place: BreedsKeys.place },
  { id: 'configuracoes', icon: 'configuracoes', profiles: ['manager'], place: SettingsKeys.place },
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
