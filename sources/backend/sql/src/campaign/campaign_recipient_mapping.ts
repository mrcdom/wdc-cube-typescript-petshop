/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a campaign's recipients (child table `campaign_recipients`, owned by the campaign: no repository of
 * its own; read through the campaign's projection, written by `CampaignRepositoryImpl` in cascade). Each recipient is
 * a customer (`recipient.customer`).
 */
import { CampaignRecipient } from 'petshop-backend-domain';
import { JsonQueryBuilder, type JsonQuery, type SortField } from 'wdc-framework-sql';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { CampaignRepositoryImpl } from './campaign_repository_impl';
import { EN_CAMPAIGN_RECIPIENT, type EnCampaignRecipient } from './en_campaign_recipient';

export class CampaignRecipientMapping {
  static readonly QUERY: JsonQuery<CampaignRecipient, EnCampaignRecipient> = new JsonQueryBuilder<CampaignRecipient, EnCampaignRecipient>()
    .setAlias('cre')
    .setBeanFactory(() => new CampaignRecipient())
    .setTableFactory((alias) => EN_CAMPAIGN_RECIPIENT.as(alias))
    .setOrdering((t) => CampaignRecipientMapping.orderingOf(t))
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (t) => t.POS,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'campaign',
        (b) => b.campaign,
        (b, v) => (b.campaign = v),
        CampaignRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CAMPAIGN_ID)),
        (key) => key.addI64('id', (t) => t.CAMPAIGN_ID),
      );
      qb.addBeanField(
        'customer',
        (b) => b.customer,
        (b, v) => (b.customer = v),
        CustomerRepositoryImpl.QUERY,
        (cq) => cq.where(cq.getChildTable().ID.eq(cq.getSuperTable().CUSTOMER_ID), CustomerRepositoryImpl.applyConditions(cq)),
        (key) => key.addI64('id', (t) => t.CUSTOMER_ID),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(t: EnCampaignRecipient): SortField[] {
    return [t.POS.asc()];
  }
}
