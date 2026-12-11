/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/dashboard` (Painel): the place and the names it reads and writes.
 */
import { readPeriod, type Period } from '../../../../components/period-picker/period';
import { readCodes, writeList } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import { CARD_IDS, DEFAULT_CARDS, DEFAULT_PERIOD, type CardId } from './cards';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'pn';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Período dos agregados (faturamento diário, mais vendidos). */
  period: `${PREFIX}a`,
  /** Cartões abertos, na ordem (segmentos empilhados, padrão 9.3). */
  cards: `${PREFIX}b`,
} as const;

/** Keys of `/store/dashboard`. */
export class DashboardKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('dashboard', async (app: RootPresenter) => {
    const { DashboardPresenter } = await import('./dashboard.presenter');
    return new DashboardPresenter(app);
  });

  /** Period: closed choice; the default stays out of the address. */
  get period(): Period {
    return readPeriod(this._intent.getParameterAsString(P.period)) ?? DEFAULT_PERIOD;
  }

  set period(value: Period) {
    this._intent.setParameter(P.period, value === DEFAULT_PERIOD ? undefined : value);
  }

  /**
   * Cartões: só os conhecidos, sem repetidos, na ordem pedida. Sem o parâmetro, os padrão; com ele vazio
   * (`pnb=-`), nenhum.
   */
  get cards(): CardId[] {
    const raw = this._intent.getParameterAsString(P.cards);
    if (raw === undefined) return [...DEFAULT_CARDS];
    if (raw === NONE) return [];
    const known = readCodes(raw, CARD_IDS.length).filter((code): code is CardId => (CARD_IDS as readonly string[]).includes(code));
    return known.length ? known : [...DEFAULT_CARDS];
  }

  set cards(value: CardId[]) {
    const same = value.length === DEFAULT_CARDS.length && value.every((id, i) => id === DEFAULT_CARDS[i]);
    this._intent.setParameter(P.cards, same ? undefined : value.length ? writeList(value) : NONE);
  }
}

/** Marca de "nenhum cartão" (a ausência do parâmetro é o padrão). */
const NONE = '-';
