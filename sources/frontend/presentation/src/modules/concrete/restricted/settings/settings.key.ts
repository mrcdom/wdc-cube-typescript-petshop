/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys de `/store/settings` (Configurações): o place e os nomes que ele lê e escreve.
 */
import { readChoice } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import type { SettingsPresenter } from './settings.presenter';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'cg';

/** Seções, na ordem da lista. */
export const SETTINGS_SECTIONS = ['unit', 'hours', 'users', 'appearance', 'api'] as const;
/** Seção das Configurações. */
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Seção. */
  section: `${PREFIX}a`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A tela: o diálogo de usuário a avisa depois de gravar (`refreshUsers`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys de `/store/settings`. */
export class SettingsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('settings', async (app: RootPresenter) => {
    const { SettingsPresenter } = await import('./settings.presenter');
    return new SettingsPresenter(app);
  });

  /** Seção: escolha fechada; a padrão (unidade) fica fora do endereço. */
  get section(): SettingsSection {
    return readChoice(this._intent.getParameterAsString(P.section), SETTINGS_SECTIONS) ?? 'unit';
  }

  set section(value: SettingsSection) {
    this._intent.setParameter(P.section, value === 'unit' ? undefined : value);
  }

  /** A tela das Configurações (dona da lista de usuários). */
  get screen(): SettingsPresenter | undefined {
    return this._intent.attributes.get(A.screen) as SettingsPresenter | undefined;
  }

  set screen(value: SettingsPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
