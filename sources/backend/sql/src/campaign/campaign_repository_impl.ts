/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The campaigns over SQL: translatable title and content, the banner (a file), the recipients (child table, in
 * cascade, each one a customer) and the derived recipient count.
 */
import { Campaign, CampaignCriteria, CampaignRepository, type CampaignRecipient } from 'petshop-backend-domain';
import { InvalidRequestException, Repository, RowCap } from 'wdc-framework-domain';
import {
  CriterionTranslator,
  deleteFrom,
  insertInto,
  JsonQueryBuilder,
  nextval,
  noCondition,
  select,
  sql,
  update,
  type Condition,
  type Field,
  type Insert,
  type JsonChildQueryBuilder,
  type JsonQuery,
  type SortField,
} from 'wdc-framework-sql';
import { SqlRepositoryBase, type TranslatedColumns } from '../base/sql_repository_base';
import { FileRecordRepositoryImpl } from '../file_record/file_record_repository_impl';
import { CampaignRecipientMapping } from './campaign_recipient_mapping';
import { EN_CAMPAIGN, SQ_CAMPAIGN, type EnCampaign } from './en_campaign';
import { EN_CAMPAIGN_RECIPIENT, type EnCampaignRecipient } from './en_campaign_recipient';

type CampaignStatus = NonNullable<Campaign['status']>;

const changed = Repository.changed;
const { json, translated } = SqlRepositoryBase;
const titleOf = (t: EnCampaign): TranslatedColumns => [t.TITLE, t.TITLE_PT, t.TITLE_IT];
const htmlOf = (t: EnCampaign): TranslatedColumns => [t.HTML, t.HTML_PT, t.HTML_IT];

/** The recipients as values (what `update` compares to decide whether to rewrite them). */
const recipientsOf = (c: Campaign) => c.recipients?.map((r) => r.customer?.id);

/** A status read from the column (an unknown text: none). */
const parseStatus = (text: string): CampaignStatus | null => (text === 'draft' || text === 'scheduled' || text === 'sent' ? text : null);

/** How many recipients the campaign in row `t` has (the child table's key starts with the campaign). */
function recipientCountExpr(t: EnCampaign): Field<number> {
  return sql<number>`(SELECT count(*) FROM campaign_recipients recipient_count_r WHERE recipient_count_r.campaign_id = ${t.ID})`;
}

/** The customer keys of the recipients of the campaign in row `t`, in order, as JSON text (`[]` when none). */
function recipientIdsExpr(t: EnCampaign): Field<string> {
  return sql<string>`(SELECT COALESCE(json_agg(recipient_ids_r.customer_id ORDER BY recipient_ids_r.pos), '[]')::text FROM campaign_recipients recipient_ids_r WHERE recipient_ids_r.campaign_id = ${t.ID})`;
}

export class CampaignRepositoryImpl extends SqlRepositoryBase<Campaign, CampaignCriteria, number> implements CampaignRepository {
  static readonly QUERY: JsonQuery<Campaign, EnCampaign> = new JsonQueryBuilder<Campaign, EnCampaign>()
    .setAlias('cam')
    .setBeanFactory(() => new Campaign())
    .setTableFactory((alias) => EN_CAMPAIGN.as(alias))
    .setOrdering((t, criteria) => CampaignRepositoryImpl.orderingOf(t, criteria))
    .setProjectionCheck((projection) => CampaignRepositoryImpl.checkProjection(projection))
    .addI64(
      'id',
      (b) => b.id,
      (b, v) => (b.id = v),
      (t) => t.ID,
    )
    .addStr(
      'title',
      (b) => b.title,
      (b, v) => (b.title = v),
      (t) => translated(titleOf(t)),
    )
    .addStr(
      'html',
      (b) => b.html,
      (b, v) => (b.html = v),
      (t) => translated(htmlOf(t)),
    )
    .addStr(
      'audienceFilter',
      (b) => b.audienceFilter,
      (b, v) => (b.audienceFilter = v),
      (t) => t.AUDIENCE_FILTER,
    )
    .addEnm(
      'status',
      (b) => b.status,
      (b, v) => (b.status = v),
      'draft',
      parseStatus,
      (t) => t.STATUS,
    )
    // derived, read-only: the size of the recipient list
    .addI32(
      'recipientCount',
      (b) => b.recipientCount,
      (b, v) => (b.recipientCount = v),
      (t) => recipientCountExpr(t),
    )
    // derived, read-only: the recipients' keys in order, as one JSON array
    .addStr(
      'recipientIds',
      (b) => (b.recipientIds == null ? undefined : '[]'),
      (b, v) => (b.recipientIds = json(v)),
      (t) => recipientIdsExpr(t),
    )
    .lazy((qb) => {
      qb.addBeanField(
        'banner',
        (b) => b.banner,
        (b, v) => (b.banner = v),
        FileRecordRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().BANNER_ID), FileRecordRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.BANNER_ID),
      );
      qb.addBeanListField(
        'recipients',
        (b) => b.recipients,
        (b, v) => (b.recipients = v),
        CampaignRecipientMapping.QUERY,
        (cq) => cq.where(cq.getChildTable().CAMPAIGN_ID.eq(cq.getSuperTable().ID)),
      );
    })
    .build();

  /**
   * What a query that starts from the campaigns must not be asked for: the recipients of a campaign with the
   * campaign's recipients again (a recipient's campaign is the way back of the campaign's recipients).
   */
  static checkProjection(projection: Campaign): void {
    for (const recipient of projection.recipients ?? []) {
      if ((recipient?.campaign?.recipients?.length ?? 0) > 0) {
        throw new InvalidRequestException("The recipients of a campaign do not bring the campaign's recipients again");
      }
    }
  }

  /** No ordering provisioned: by key. */
  static orderingOf(t: EnCampaign, _criteria: unknown): SortField[] {
    return [t.ID.asc()];
  }

  // :: Conditions (also for the mappings that filter a collection of campaigns)

  static applyConditions(cq: JsonChildQueryBuilder<unknown, EnCampaign>): Condition {
    return cq.criteria instanceof CampaignCriteria ? CampaignRepositoryImpl.conditions(cq.getChildTable(), cq.criteria) : noCondition();
  }

  static conditions(t: EnCampaign, criteria: CampaignCriteria | null | undefined): Condition {
    return new ApplyConditions(t).apply(criteria);
  }

  // :: CampaignRepository

  newProjection(): Campaign {
    return CampaignRepository.newProjection();
  }

  fetchById(id: number, projection?: Campaign | null): Promise<Campaign | null> {
    return CampaignRepository.fetchById(this, id, projection);
  }

  count(criteria: CampaignCriteria): Promise<number> {
    return this.countWhere(EN_CAMPAIGN, (t) => CampaignRepositoryImpl.conditions(t, criteria));
  }

  async fetch(criteria: CampaignCriteria, offset = 0, limit = 0): Promise<Campaign[]> {
    const queryLimit = RowCap.queryLimit(offset, limit);
    const projection = SqlRepositoryBase.projectionFrom(criteria?.projection, () => this.newProjection());
    const rows = await this.fetchBeans(CampaignRepositoryImpl.QUERY, projection, (t, q) =>
      this.slice(
        t,
        q,
        (x) => x.ID,
        (x) => CampaignRepositoryImpl.conditions(x, criteria),
        (x) => CampaignRepositoryImpl.orderingOf(x, criteria),
        offset,
        queryLimit,
      ),
    );
    return RowCap.fetched(limit, rows);
  }

  async insert(campaign: Campaign): Promise<boolean> {
    campaign.id ??= await nextval(this.executor, SQ_CAMPAIGN);
    const step = insertInto(EN_CAMPAIGN).set(EN_CAMPAIGN.ID, campaign.id);
    this.setTranslated(step, titleOf(EN_CAMPAIGN), campaign.title, true);
    this.setTranslated(step, htmlOf(EN_CAMPAIGN), campaign.html, true);
    if (campaign.banner?.id != null) step.set(EN_CAMPAIGN.BANNER_ID, campaign.banner.id);
    if (campaign.audienceFilter != null) step.set(EN_CAMPAIGN.AUDIENCE_FILTER, campaign.audienceFilter);
    if (campaign.status != null) step.set(EN_CAMPAIGN.STATUS, campaign.status);
    const inserted = (await this.execute(() => step)) > 0;
    if (inserted) await this.insertChildren(EN_CAMPAIGN_RECIPIENT, (t) => t.CAMPAIGN_ID, campaign.id, campaign.recipients, setRecipient);
    return inserted;
  }

  async update(newBean: Campaign, oldBean?: Campaign | null, projection?: Campaign | null): Promise<boolean> {
    const id = SqlRepositoryBase.requireKey(newBean?.id, 'update of Campaign');
    if (projection == null) {
      projection = this.newProjection();
      oldBean ??= {};
    }
    const step = update(EN_CAMPAIGN).set(EN_CAMPAIGN.ID, id);
    let hasChanges = false;
    if (changed(newBean, oldBean, projection, (c) => c.title)) {
      this.setTranslated(step, titleOf(EN_CAMPAIGN), newBean.title, false);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.html)) {
      this.setTranslated(step, htmlOf(EN_CAMPAIGN), newBean.html, false);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.banner?.id)) {
      step.set(EN_CAMPAIGN.BANNER_ID, newBean.banner?.id ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.audienceFilter)) {
      step.set(EN_CAMPAIGN.AUDIENCE_FILTER, newBean.audienceFilter ?? null);
      hasChanges = true;
    }
    if (changed(newBean, oldBean, projection, (c) => c.status)) {
      step.set(EN_CAMPAIGN.STATUS, newBean.status ?? null);
      hasChanges = true;
    }
    let updated = hasChanges && (await this.execute(() => step.where(EN_CAMPAIGN.ID.eq(id)))) > 0;
    // the recipients: rewritten when projected and changed
    if (changed(newBean, oldBean, projection, recipientsOf)) {
      await this.replaceChildren(EN_CAMPAIGN_RECIPIENT, (t) => t.CAMPAIGN_ID, id, newBean.recipients, setRecipient);
      updated = true;
    }
    return updated;
  }

  async delete(criteria: CampaignCriteria): Promise<number> {
    // campaigns go by any of their fields, but not by none: empty criteria would delete every campaign
    if (!SqlRepositoryBase.hasAnyCriterion(criteria)) throw new InvalidRequestException('delete of Campaign without any criterion');
    const where = () => CampaignRepositoryImpl.conditions(EN_CAMPAIGN, criteria);
    await this.deleteChildrenWhere(
      EN_CAMPAIGN_RECIPIENT,
      (t) => t.CAMPAIGN_ID,
      () => select(EN_CAMPAIGN.ID).from(EN_CAMPAIGN).where(where()),
    );
    return this.execute(() => deleteFrom(EN_CAMPAIGN).where(where()));
  }
}

/** A recipient's columns. */
function setRecipient(step: Insert, t: EnCampaignRecipient, recipient: CampaignRecipient): void {
  step.set(t.CUSTOMER_ID, SqlRepositoryBase.requireKey(recipient.customer?.id, 'recipient of Campaign'));
}

/** The campaigns' criteria → conditions over a table instance. */
class ApplyConditions {
  constructor(readonly t: EnCampaign) {}

  apply(criteria: CampaignCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    return CriterionTranslator.and([
      CriterionTranslator.translate(this.t.ID, criteria.campaignId()),
      CriterionTranslator.translate(this.t.STATUS, criteria.status()),
      CriterionTranslator.translate(this.t.BANNER_ID, criteria.bannerId()),
      CriterionTranslator.anyOf(criteria.anyOf() as CampaignCriteria[], (group) => this.apply(group)),
    ]);
  }
}
