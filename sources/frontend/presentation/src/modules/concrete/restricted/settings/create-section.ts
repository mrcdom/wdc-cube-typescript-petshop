/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Creates the Settings section by name (in a separate file: the sections extend `SectionPresenter`).
 */
import type { SettingsSection } from './settings.key';
import type { SettingsPresenter } from './settings.presenter';
import type { SectionPresenter } from './section.presenter';
import { ApiSection } from './api-section.presenter';
import { AppearanceSection } from './appearance-section.presenter';
import { HoursSection } from './hours-section.presenter';
import { UnitSection } from './unit-section.presenter';
import { UsersSection } from './users-section.presenter';

/** Creates the section. */
export function createSection(section: SettingsSection, owner: SettingsPresenter): SectionPresenter {
  switch (section) {
    case 'unit':
      return new UnitSection(owner);
    case 'hours':
      return new HoursSection(owner);
    case 'users':
      return new UsersSection(owner);
    case 'appearance':
      return new AppearanceSection(owner);
    case 'api':
      return new ApiSection(owner);
  }
}
