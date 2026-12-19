/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales' criteria → conditions over a table instance (`SaleRepositoryImpl.conditions`, and the aggregates'): the
 * columns, an item of a product, a payment of a method, and the words searched in the number and the names.
 */
import type { SaleCriteria } from 'petshop-backend-domain';
import { condition, CriterionTranslator, exists, noCondition, selectOne, type Condition, type QueryContext } from 'wdc-persistence-sql';
import { containsFolded, foldedWords } from '../base/folded_words';
import { EN_CUSTOMER } from '../customer/en_customer';
import { EN_USER } from '../user/en_user';
import type { EnSale } from './en_sale';
import { EN_SALE_ITEM } from './en_sale_item';
import { EN_SALE_PAYMENT } from './en_sale_payment';

/** The sales' criteria → conditions over a table instance. */
export class SaleConditions {
  constructor(
    readonly t: EnSale,
    readonly ctx: QueryContext,
  ) {}

  apply(criteria: SaleCriteria | null | undefined): Condition {
    if (criteria == null) return noCondition();
    const t = this.t;
    return CriterionTranslator.and([
      CriterionTranslator.translate(t.ID, criteria.saleId()),
      CriterionTranslator.translate(t.UNIT_ID, criteria.unitId()),
      CriterionTranslator.translate(t.CASH_ID, criteria.cashId()),
      CriterionTranslator.translate(t.SELLER_ID, criteria.sellerId()),
      CriterionTranslator.translate(t.CUSTOMER_ID, criteria.customerId()),
      CriterionTranslator.translate(t.STATUS, criteria.status()),
      CriterionTranslator.translate(t.AT, criteria.at()),
      this.withItem(criteria),
      this.withPayment(criteria),
      this.search(criteria),
      CriterionTranslator.anyOf(criteria.anyOf() as SaleCriteria[], (group) => this.apply(group)),
    ]);
  }

  /**
   * Each word in the sale's number (a substring of it), the customer's or the seller's name (folded patterns: the
   * trigram indexes of migration 5 on those names).
   */
  private search(criteria: SaleCriteria): Condition | null {
    const { t, ctx } = this;
    return foldedWords(criteria.search(), (word) => {
      const c = EN_CUSTOMER.as(ctx.alias('scu'));
      const u = EN_USER.as(ctx.alias('sus'));
      return [
        condition`strpos(${t.ID}::text, ${word}) > 0`,
        exists(selectOne().from(c).where(c.ID.eq(t.CUSTOMER_ID), containsFolded(c.NAME, word))),
        exists(selectOne().from(u).where(u.ID.eq(t.SELLER_ID), containsFolded(u.NAME, word))),
      ];
    });
  }

  /** An item of the product (index `sale_items_ref`). */
  private withItem(criteria: SaleCriteria): Condition | null {
    const i = EN_SALE_ITEM.as('item_of_sale');
    const onProduct = CriterionTranslator.translate(i.REF_ID, criteria.productId());
    return onProduct === null ? null : exists(selectOne().from(i).where(i.SALE_ID.eq(this.t.ID), i.KIND.eq('product'), onProduct));
  }

  /** A payment of the method (primary key of `sale_payments`). */
  private withPayment(criteria: SaleCriteria): Condition | null {
    const p = EN_SALE_PAYMENT.as('payment_of_sale');
    const onMethod = CriterionTranslator.translate<string>(p.METHOD, criteria.paymentMethod());
    return onMethod === null ? null : exists(selectOne().from(p).where(p.SALE_ID.eq(this.t.ID), onMethod));
  }
}
