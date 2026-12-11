/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The campaigns in memory: translatable title and content, the banner (a file), the recipients (child table, in
 * cascade, each one a customer) and the derived recipient count.
 */
import { Campaign, CampaignCriteria, CampaignRepository, type CampaignRecipient } from 'petshop-backend-domain';
import { InvalidRequestException, Repository } from 'wdc-framework-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import { MemoryScope } from '../base/memory_scope';
import { FileRecordRepositoryImpl } from '../file_record/file_record_repository_impl';
import type { StoredRow } from '../tables';
import { CampaignRecipientMapping } from './campaign_recipient_mapping';

type CampaignRow = StoredRow<'campaigns'>;
const changed = Repository.changed;
const { translated } = MemoryRepositoryBase;

/** The recipients as values (what `update` compares to decide whether to rewrite them). */
const recipientsOf = (c: Campaign) => c.recipients?.map((r) => r.customer?.id);
const recipientRow = (recipient: CampaignRecipient) => ({ customerId: MemoryRepositoryBase.requireKey(recipient.customer?.id, 'recipient of Campaign') });

/** The recipients of each campaign (by the child rows' campaign, over the scope's tables). */
const recipientsByCampaign = MemoryScope.source((db) => db.child('campaign_recipients')).index!((r) => r['campaignId']);

export class CampaignRepositoryImpl extends MemoryRepositoryBase<Campaign, CampaignCriteria, number> implements CampaignRepository {
  static readonly QUERY: MemoryQuery<Campaign, CampaignRow> = new MemoryQueryBuilder<Campaign, CampaignRow>()
    .setBeanFactory(() => new Campaign())
    .setTable(MemoryScope.source((db) => db.tables.campaigns))
    .setOrdering((criteria) => CampaignRepositoryImpl.orderingOf(criteria))
    .setProjectionCheck((projection) => CampaignRepositoryImpl.checkProjection(projection))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (r) => r.id,
    )
    .addStr(
      'title',
      (b) => b.title,
      (b, v) => (b.title = v),
      (r) => translated(r, 'title'),
    )
    .addStr(
      'html',
      (b) => b.html,
      (b, v) => (b.html = v),
      (r) => translated(r, 'html'),
    )
    .addStr(
      'audienceFilter',
      (b) => b.audienceFilter,
      (b, v) => (b.audienceFilter = v),
      (r) => r.audienceFilter,
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      (r) => r.status,
      'draft',
    )
    // derived, read-only: the size of the recipient list
    .addI32(
      'recipientCount',
      (b) => b.recipientCount,
      (b, v) => (b.recipientCount = v),
      (r) => recipientsByCampaign.get(r.id).length,
    )
    // derived, read-only: the recipients' keys in order
    .addField(
      'recipientIds',
      (b) => b.recipientIds,
      (b, v) => (b.recipientIds = v),
      (r) =>
        recipientsByCampaign
          .get(r.id)
          .slice()
          .sort((a, b) => (a['pos'] as number) - (b['pos'] as number))
          .map((c) => c['customerId'] as number),
      [],
    )
    .lazy((qb) => {
      qb.addBeanField(
        'banner',
        (b) => b.banner,
        (b, v) => (b.banner = v),
        FileRecordRepositoryImpl.QUERY,
        { parent: (r) => r.bannerId, child: (r) => r.id },
        (key) => key.addI64('id', (r) => r.bannerId),
      );
      qb.addBeanListField(
        'recipients',
        (b) => b.recipients,
        (b, v) => (b.recipients = v),
        CampaignRecipientMapping.QUERY,
        { parent: (r) => r.id, child: (r) => r['campaignId'] },
      );
    })
    .lazy((qb) => CampaignRepositoryImpl.applyConditions(qb))
    .build();

  /** What a query that starts from the campaigns must not be asked for (see the SQL repository). */
  static checkProjection(projection: Campaign): void {
    for (const recipient of projection.recipients ?? []) {
      if ((recipient?.campaign?.recipients?.length ?? 0) > 0) {
        throw new InvalidRequestException("The recipients of a campaign do not bring the campaign's recipients again");
      }
    }
  }

  /** No ordering provisioned: by key. */
  static orderingOf(_criteria: unknown): SortKey<CampaignRow>[] {
    return [MemoryOrder.asc((r) => r.id)];
  }

  // :: Conditions (the criteria's fields over the row; a collection of campaigns filters with these too)

  static applyConditions(qb: MemoryQueryBuilder<Campaign, CampaignRow>): void {
    qb.addCriterion('campaignId', (r) => r.id)
      .addCriterion('status', (r) => r.status)
      .addCriterion('bannerId', (r) => r.bannerId);
  }

  // :: CampaignRepository

  newProjection(): Campaign {
    return CampaignRepository.newProjection();
  }

  fetchById(id: number, projection?: Campaign | null): Promise<Campaign | null> {
    return CampaignRepository.fetchById(this, id, projection);
  }

  async count(criteria: CampaignCriteria): Promise<number> {
    return this.inScope(() => CampaignRepositoryImpl.QUERY.count(criteria));
  }

  async fetch(criteria: CampaignCriteria, offset = 0, limit = 0): Promise<Campaign[]> {
    const projection = MemoryRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    return this.inScope(() => CampaignRepositoryImpl.QUERY.fetch(criteria, projection, offset, limit));
  }

  async insert(campaign: Campaign): Promise<boolean> {
    const table = this.db.tables.campaigns;
    campaign.id ??= table.nextId();
    const row: Record<string, unknown> = {
      id: campaign.id,
      bannerId: campaign.banner?.id ?? null,
      audienceFilter: campaign.audienceFilter ?? '',
      status: campaign.status ?? 'draft',
    };
    this.setTranslated(row, 'title', campaign.title, true);
    this.setTranslated(row, 'html', campaign.html, true);
    table.insert(row as unknown as CampaignRow);
    this.insertChildren(this.db.child('campaign_recipients'), 'campaignId', campaign.id, campaign.recipients, recipientRow);
    return true;
  }

  async update(newBean: Campaign, oldBean?: Campaign | null, projection?: Campaign | null): Promise<boolean> {
    const id = MemoryRepositoryBase.requireKey(newBean?.id, 'update of Campaign');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    if (!this.db.tables.campaigns.has(id)) return false;
    const changes: Record<string, unknown> = {};
    if (changed(newBean, oldBean, projection, (c) => c.title)) this.setTranslated(changes, 'title', newBean.title, false);
    if (changed(newBean, oldBean, projection, (c) => c.html)) this.setTranslated(changes, 'html', newBean.html, false);
    if (changed(newBean, oldBean, projection, (c) => c.banner?.id)) changes['bannerId'] = newBean.banner?.id ?? null;
    if (changed(newBean, oldBean, projection, (c) => c.audienceFilter)) changes['audienceFilter'] = newBean.audienceFilter ?? '';
    if (changed(newBean, oldBean, projection, (c) => c.status)) changes['status'] = newBean.status ?? 'draft';
    let updated = Object.keys(changes).length > 0 && this.db.tables.campaigns.patch(id, changes as Partial<CampaignRow>);
    // the recipients: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, recipientsOf)) {
      this.replaceChildren(this.db.child('campaign_recipients'), 'campaignId', id, newBean.recipients, recipientRow);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: CampaignCriteria): Promise<number> {
    // campaigns go by any of their fields, but not by none: empty criteria would delete every campaign
    if (!MemoryRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Campaign without any criterion');
    const ids = this.inScope(() => CampaignRepositoryImpl.QUERY.rows(criteria).map((r) => r.id));
    this.deleteChildren(this.db.child('campaign_recipients'), 'campaignId', ids);
    for (const id of ids) this.db.tables.campaigns.delete(id);
    return ids.length;
  }
}
