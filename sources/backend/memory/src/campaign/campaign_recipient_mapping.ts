/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of a campaign's recipients (child table `campaign_recipients`, owned by the campaign: no repository of
 * its own; read through the campaign's projection, written by `CampaignRepositoryImpl` in cascade). Each recipient is
 * a customer (`recipient.customer`).
 */
import { CampaignRecipient, type ChildRow } from 'petshop-backend-domain';
import { MemoryOrder, MemoryQueryBuilder, type MemoryQuery, type SortKey } from 'wdc-framework-memory';
import { MemoryScope } from '../base/memory_scope';
import { CustomerRepositoryImpl } from '../customer/customer_repository_impl';
import { CampaignRepositoryImpl } from './campaign_repository_impl';

export class CampaignRecipientMapping {
  static readonly QUERY: MemoryQuery<CampaignRecipient, ChildRow> = new MemoryQueryBuilder<CampaignRecipient, ChildRow>()
    .setBeanFactory(() => new CampaignRecipient())
    .setTable(MemoryScope.source((db) => db.child('campaign_recipients')))
    .setOrdering(() => CampaignRecipientMapping.orderingOf())
    .addI32(
      'position',
      (b) => b.position,
      (b, v) => (b.position = v),
      (r) => r['pos'] as number,
    )
    .lazy((qb) => {
      qb.addBeanField(
        'campaign',
        (b) => b.campaign,
        (b, v) => (b.campaign = v),
        CampaignRepositoryImpl.QUERY,
        { parent: (r) => r['campaignId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['campaignId'] as number),
      );
      qb.addBeanField(
        'customer',
        (b) => b.customer,
        (b, v) => (b.customer = v),
        CustomerRepositoryImpl.QUERY,
        { parent: (r) => r['customerId'], child: (r) => r.id },
        (key) => key.addI64('id', (r) => r['customerId'] as number),
      );
    })
    .build();

  /** The list order. */
  static orderingOf(): SortKey<ChildRow>[] {
    return [MemoryOrder.asc((r) => r['pos'])];
  }
}
