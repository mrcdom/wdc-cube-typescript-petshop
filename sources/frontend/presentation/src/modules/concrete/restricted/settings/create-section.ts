/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cria a seção das Configurações pelo nome (num arquivo à parte: as seções estendem `SectionPresenter`).
 */
import type { SettingsSection } from './settings.key';
import type { SettingsPresenter } from './settings.presenter';
import type { SectionPresenter } from './section.presenter';
import { ApiSection } from './api-section.presenter';
import { AppearanceSection } from './appearance-section.presenter';
import { HoursSection } from './hours-section.presenter';
import { UnitSection } from './unit-section.presenter';
import { UsersSection } from './users-section.presenter';

/** Cria a seção. */
export function createSection(section: SettingsSection, owner: SettingsPresenter): SectionPresenter {
  switch (section) {
    case 'unidade':
      return new UnitSection(owner);
    case 'horarios':
      return new HoursSection(owner);
    case 'usuarios':
      return new UsersSection(owner);
    case 'aparencia':
      return new AppearanceSection(owner);
    case 'api':
      return new ApiSection(owner);
  }
}
