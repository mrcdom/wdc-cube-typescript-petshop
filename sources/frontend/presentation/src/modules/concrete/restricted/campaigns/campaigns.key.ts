/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Keys de `/store/campaigns` (Campanhas): o place e os nomes que ele lê e escreve.
 */
import { readChoice } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import { CAMPAIGN_STATUSES, type CampaignStatus } from 'petshop-shared-api';
import type { CampaignsPresenter } from './campaigns.presenter';

/** Prefixo dos nomes deste arquivo — único no aplicativo. */
const PREFIX = 'cm';

/** Parâmetros: vão para o endereço. Código local único NESTE arquivo. */
const P = {
  /** Filtro por situação (sem ele, todas). */
  status: `${PREFIX}a`,
} as const;

/** Atributos: não vão para o endereço. */
const A = {
  /** A tela da lista: o editor a avisa depois de gravar (`refresh`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys de `/store/campaigns`. */
export class CampaignsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('campaigns', async (app: RootPresenter) => {
    const { CampaignsPresenter } = await import('./campaigns.presenter');
    return new CampaignsPresenter(app);
  });

  /** Situação: escolha fechada, ou `undefined` (todas). */
  get status(): CampaignStatus | undefined {
    return readChoice(this._intent.getParameterAsString(P.status), CAMPAIGN_STATUSES);
  }

  set status(value: CampaignStatus | undefined) {
    this._intent.setParameter(P.status, value);
  }

  /** A tela da lista (dona dos dados que o editor muda). */
  get screen(): CampaignsPresenter | undefined {
    return this._intent.attributes.get(A.screen) as CampaignsPresenter | undefined;
  }

  set screen(value: CampaignsPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
