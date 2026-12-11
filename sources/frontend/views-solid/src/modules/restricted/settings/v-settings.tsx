/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Configurações: a lista de seções à esquerda e a seção ativa à direita. As seções já visitadas ficam montadas
 * (escondidas), como o deck da apresentação: voltar a uma seção encontra o que foi digitado. Seções: dados da
 * unidade, horários e feriados, usuários (com o diálogo de usuário), aparência e API da demonstração.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import {
  ApiSectionScope,
  AppearanceSectionScope,
  HoursSectionScope,
  SettingsScope,
  SettingsUserScope,
  UnitSectionScope,
  UsersSectionScope,
} from 'petshop-frontend-presentation/settings';
import { SettingsView } from './v-settings/v-settings';
import { UnitSectionView } from './v-settings/v-unit-section';
import { HoursSectionView } from './v-settings/v-hours-section';
import { UsersSectionView } from './v-settings/v-users-section';
import { AppearanceSectionView } from './v-settings/v-appearance-section';
import { ApiSectionView } from './v-settings/v-api-section';
import { SettingsUserView } from './v-settings/v-settings-user';
import './settings.css';

export { SettingsView } from './v-settings/v-settings';
export { UnitSectionView } from './v-settings/v-unit-section';
export { HoursSectionView } from './v-settings/v-hours-section';
export { UsersSectionView } from './v-settings/v-users-section';
export { AppearanceSectionView } from './v-settings/v-appearance-section';
export { ApiSectionView } from './v-settings/v-api-section';
export { SettingsUserView } from './v-settings/v-settings-user';

/** Registra as views das configurações. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(SettingsScope, SettingsView);
  rv(UnitSectionScope, UnitSectionView);
  rv(HoursSectionScope, HoursSectionView);
  rv(UsersSectionScope, UsersSectionView);
  rv(AppearanceSectionScope, AppearanceSectionView);
  rv(ApiSectionScope, ApiSectionView);
  rv(SettingsUserScope, SettingsUserView);
}
