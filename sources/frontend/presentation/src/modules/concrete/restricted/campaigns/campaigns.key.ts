/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/campaigns` (Campaigns): the place and the names it reads and writes.
 */
import { readChoice } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import { CAMPAIGN_STATUSES, type CampaignStatus } from 'petshop-shared-api';
import type { CampaignsPresenter } from './campaigns.presenter';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 'cm';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Filter by status (without it, all). */
  status: `${PREFIX}a`,
} as const;

/** Attributes: do not go to the address. */
const A = {
  /** The list screen: the editor notifies it after saving (`refresh`). */
  screen: `${PREFIX}b`,
} as const;

/** Keys of `/store/campaigns`. */
export class CampaignsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('campaigns', async (app: RootPresenter) => {
    const { CampaignsPresenter } = await import('./campaigns.presenter');
    return new CampaignsPresenter(app);
  });

  /** Status: closed choice, or `undefined` (all). */
  get status(): CampaignStatus | undefined {
    return readChoice(this._intent.getParameterAsString(P.status), CAMPAIGN_STATUSES);
  }

  set status(value: CampaignStatus | undefined) {
    this._intent.setParameter(P.status, value);
  }

  /** The list screen (owner of the data the editor changes). */
  get screen(): CampaignsPresenter | undefined {
    return this._intent.attributes.get(A.screen) as CampaignsPresenter | undefined;
  }

  set screen(value: CampaignsPresenter | undefined) {
    this._intent.attributes.set(A.screen, value);
  }
}
