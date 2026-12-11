/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of `/store/settings` (Settings): the section list, the active one and the scope of each visited section.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import type { SettingsSectionScope } from './section.scope';
import { t } from '../../../../i18n/i18n';

/** A section of the list. */
export interface SectionOption {
  id: string;
  label: string;
  /** Short explanation (below the section title). */
  note: string;
}

/** Settings screen (`/store/settings`). */
@Observable
export class SettingsScope extends Scope {
  @observe() title = t('sections.settings');
  @observe() sections: readonly SectionOption[] = [];
  /** The active section (from the address). */
  @observe() section = 'unit';
  // The scopes of the sections already visited (the deck keeps each one). One field per section, not a map: replacing the
  // map would make the view redo the sections that did not change.
  @observe() unit?: SettingsSectionScope;
  @observe() hours?: SettingsSectionScope;
  @observe() users?: SettingsSectionScope;
  @observe() appearance?: SettingsSectionScope;
  @observe() api?: SettingsSectionScope;
  /** Unit of the sections that depend on it, for display. */
  @observe() unitLabel = '';

  /** Switches sections (by id). */
  onSelectSection = Scope.ASYNC_ACTION_STRING;

  /** Position of the active section (the list works by position). */
  get sectionIndex(): number {
    return this.sections.findIndex((option) => option.id === this.section);
  }

  /** The active section. */
  get current(): SectionOption | undefined {
    return this.sections[this.sectionIndex];
  }
}
