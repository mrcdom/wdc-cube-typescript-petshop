/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/store/settings` (Configurações): a lista de seções, a ativa e o scope de cada seção visitada.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import type { SettingsSectionScope } from './section.scope';
import { t } from '../../../../i18n/i18n';

/** Uma seção da lista. */
export interface SectionOption {
  id: string;
  label: string;
  /** Explicação curta (abaixo do título da seção). */
  note: string;
}

/** Tela configurações (`/store/settings`). */
@Observable
export class SettingsScope extends Scope {
  @observe() title = t('sections.settings');
  @observe() sections: readonly SectionOption[] = [];
  /** A seção ativa (do endereço). */
  @observe() section = 'unit';
  // Os scopes das seções já visitadas (o deck guarda cada uma). Um campo por seção, e não um mapa: trocar o
  // mapa faria a view refazer as seções que não mudaram.
  @observe() unit?: SettingsSectionScope;
  @observe() hours?: SettingsSectionScope;
  @observe() users?: SettingsSectionScope;
  @observe() appearance?: SettingsSectionScope;
  @observe() api?: SettingsSectionScope;
  /** Unidade das seções que dependem dela, para leitura. */
  @observe() unitLabel = '';

  /** Troca de seção (pelo id). */
  onSelectSection = Scope.ASYNC_ACTION_STRING;

  /** Posição da seção ativa (a lista trabalha por posição). */
  get sectionIndex(): number {
    return this.sections.findIndex((option) => option.id === this.section);
  }

  /** A seção ativa. */
  get current(): SectionOption | undefined {
    return this.sections[this.sectionIndex];
  }
}
