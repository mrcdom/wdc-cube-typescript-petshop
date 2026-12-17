/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { SaleCriteria } from 'petshop-backend-domain';
import { TextCriterion, Words } from 'wdc-persistence-domain';
import { EsCriterionTranslator as T, type DocQuery, type EsQuery } from 'wdc-persistence-elastic';
import { minuteOfCriterion } from '../text_minute';
import type { SaleDocument } from './sale_document';

/**
 * The sales' criteria → a query over the documents, as `SaleRepositoryImpl` reads them: the product and the payment
 * method on the document's lists of them (a sale with an item of the product, with a payment of the method — not the
 * nested items, so an aggregate over the items still reads every item of those sales); the search, each word inside the
 * sale's number or the folded name of the customer or the seller.
 */
export class SaleConditions {
  constructor(readonly documents: DocQuery<SaleDocument>) {}

  apply(criteria: SaleCriteria | null | undefined): EsQuery | null {
    if (criteria == null) return null;
    const f = (name: keyof SaleDocument & string) => this.documents.field(name);
    return T.and([
      T.translate(f('id'), criteria.saleId()),
      T.translate(f('unitId'), criteria.unitId()),
      T.translate(f('cashId'), criteria.cashId()),
      T.translate(f('sellerId'), criteria.sellerId()),
      T.translate(f('customerId'), criteria.customerId()),
      T.translate(f('status'), criteria.status()),
      // the moment's ranges over its minutes: the text's answers (text_minute.ts)
      T.translate(f('minute'), criteria.at(), minuteOfCriterion),
      T.translate(f('productIds'), criteria.productId()),
      T.translate(f('methods'), criteria.paymentMethod()),
      this.search(criteria.search()),
      T.anyOf(criteria.anyOf() as SaleCriteria[], (group) => this.apply(group)),
    ]);
  }

  /** Each word inside the sale's number, or the folded name of its customer or seller; all of them (`or()`: any). */
  search(criterion: ReturnType<SaleCriteria['search']>): EsQuery | null {
    if (!criterion.isSet()) return null;
    const each = criterion.values().map((text) => {
      const word = Words.fold(text);
      const inside = (name: keyof SaleDocument & string) => {
        const pattern = new TextCriterion<undefined>(undefined, 'search');
        pattern.containingFolded(word);
        return T.translate(this.documents.field(name), pattern);
      };
      return T.or([inside('idSearch'), inside('customerSearch'), inside('sellerSearch')]);
    });
    return criterion.disjunctive() ? T.or(each) : T.and(each);
  }
}
