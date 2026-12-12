/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Campaign } from './campaign';
import { CampaignCriteria } from './campaign_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Campaign repository: the framework's `Repository` over the `Campaign` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The recipients are an owned list (child table `campaign_recipients`, each with its customer): `insert` writes
 *   them, `update` rewrites them when projected and changed, `delete` removes them before the campaigns.
 * - `recipientCount` is derived (read-only): the size of the list, without reading it.
 * - `delete` refuses criteria without any criterion (it would delete every campaign); whether a sent campaign may go
 *   is the resource's rule.
 */
export interface CampaignRepository extends Repository<Campaign, CampaignCriteria, number> {}

/** The defaults of `CampaignRepository` (the Java interface's default methods): the implementations delegate to them. */
export const CampaignRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Campaign {
    return { id: PV.i64, title: PV.str, html: PV.str, banner: { id: PV.i64 }, audienceFilter: PV.str, status: 'draft' };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: CampaignRepository, id: number | null | undefined, projection?: Campaign | null): Promise<Campaign | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new CampaignCriteria().campaignId().eq(id), projection);
  },
} as const;
