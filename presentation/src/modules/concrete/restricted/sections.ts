/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Seções da loja: o menu da casca e quem pode entrar em cada uma (guarda por seção, `allowEntry`).
 */
import type { Place } from 'wdc-cube';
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
  /** Rótulo no menu. */
  label: string;
  /** Nome do ícone (o renderer desenha). */
  icon: string;
  /** Perfis que entram. */
  profiles: readonly Profile[];
  /** O place da seção (as telas de dentro estão sob ele). */
  place: Place;
}

/** As seções, na ordem do menu (plano, seção 1: perfis e o que acessam). */
export const SECTIONS: readonly Section[] = [
  { id: 'painel', label: 'Painel', icon: 'painel', profiles: ['gerente'], place: DashboardKeys.place },
  { id: 'agenda', label: 'Agenda', icon: 'agenda', profiles: ['gerente', 'recepcao', 'veterinario', 'banho_tosa'], place: ScheduleKeys.place },
  { id: 'tutores', label: 'Tutores', icon: 'tutores', profiles: ['gerente', 'recepcao', 'veterinario'], place: CustomersKeys.place },
  { id: 'pets', label: 'Pets', icon: 'pets', profiles: ['gerente', 'recepcao', 'veterinario', 'banho_tosa'], place: PetsKeys.place },
  { id: 'pdv', label: 'PDV', icon: 'pdv', profiles: ['gerente', 'recepcao', 'caixa'], place: PosKeys.place },
  { id: 'vendas', label: 'Vendas', icon: 'vendas', profiles: ['gerente', 'recepcao', 'caixa'], place: SalesKeys.place },
  { id: 'caixa', label: 'Caixa', icon: 'caixa', profiles: ['gerente', 'caixa'], place: CashKeys.place },
  { id: 'servicos', label: 'Serviços', icon: 'servicos', profiles: ['gerente'], place: ServicesKeys.place },
  { id: 'produtos', label: 'Produtos', icon: 'produtos', profiles: ['gerente'], place: ProductsKeys.place },
  { id: 'estoque', label: 'Estoque', icon: 'estoque', profiles: ['gerente'], place: StockKeys.place },
  { id: 'fornecedores', label: 'Fornecedores', icon: 'fornecedores', profiles: ['gerente'], place: SuppliersKeys.place },
  { id: 'campanhas', label: 'Campanhas', icon: 'campanhas', profiles: ['gerente'], place: CampaignsKeys.place },
  { id: 'relatorios', label: 'Relatórios', icon: 'relatorios', profiles: ['gerente'], place: ReportsKeys.place },
  { id: 'racas', label: 'Raças', icon: 'racas', profiles: ['gerente'], place: BreedsKeys.place },
  { id: 'configuracoes', label: 'Configurações', icon: 'configuracoes', profiles: ['gerente'], place: SettingsKeys.place },
];

/** As seções em que o perfil entra, na ordem do menu. */
export function sectionsFor(profile: Profile): Section[] {
  return SECTIONS.filter((section) => section.profiles.includes(profile));
}
