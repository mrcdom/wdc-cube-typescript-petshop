/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/:id/receipt` on the server: the receipt in HTML, in the request language (the data — unit, items, people —
 * stay as they are). The document goes out as a `RestBinary` (`text/html`, displayed inline); the Outcome carries the
 * same document as a `RestFile`, the client's shape.
 */
import { SaleReceiptGet, type RestBinary, type RestResponse } from 'petshop-shared-api';
import type { Sale } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { money, type Translator } from '../../i18n/i18n';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import type { Caller } from '../../rest/params';
import { escapeXml } from 'petshop-backend-domain/util/text';
import { saleDetailProjection, saleItemName, saleOf, saleRowOf } from '../shared-data';
import { findSale } from './sale_mapping';

const HTML = 'text/html';
const PV = ProjectionValues.INSTANCE;

export class SaleReceiptGetImpl extends ApiImpl<SaleReceiptGet> {
  /** The document each action's `execute` built, which `encode` delivers (one implementation for every request). */
  readonly #documents = new WeakMap<SaleReceiptGet, RestBinary>();

  constructor() {
    super(SaleReceiptGet);
  }

  async execute(action: SaleReceiptGet, session: ServerSession): Promise<SaleReceiptGet.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    // the detail, with the unit's name and address
    // prettier-ignore
    const sale = await findSale(caller, action.id, {
      ...saleDetailProjection(),
      unit: { id: PV.i64, name: PV.str, city: PV.str, state: PV.str },
    });
    const html = await receiptHtml(caller, session.i18n, sale);
    this.#documents.set(action, { bytes: html, contentType: HTML });
    return action.outcome({ receipt: { content: new Blob([html], { type: HTML }), contentType: HTML } });
  }

  override encode(action: SaleReceiptGet, outcome: SaleReceiptGet.Outcome): RestResponse {
    return { status: outcome.status, body: this.#documents.get(action) };
  }
}

/** The receipt in HTML. */
async function receiptHtml(caller: Caller, i18n: Translator, bean: Sale): Promise<string> {
  const { repo } = caller;
  const formatMoney = (cents: number) => i18n.money(cents);
  const unit = { name: bean.unit?.name ?? '', city: bean.unit?.city ?? '', state: bean.unit?.state ?? '' };
  const sale = saleOf(bean);
  const row = saleRowOf(bean);
  const names = (bean.items ?? []).map((i) => saleItemName(i, repo.context.locale));
  const lines = sale.items
    .map(
      (i, k) =>
        `<tr><td>${escapeXml(names[k]!)}</td><td class="n">${i.quantity}</td><td class="n">${formatMoney(i.price)}</td><td class="n">${i.discount ? `−${formatMoney(i.discount)}` : ''}</td><td class="n">${formatMoney(i.price * i.quantity - i.discount)}</td></tr>`,
    )
    .join('');
  const payments = sale.payments
    .map((p) => `<li>${i18n.t(`receipt.methods.${p.method}`)}${p.installments > 1 ? ` (${p.installments}x)` : ''}: ${formatMoney(p.amount)}</li>`)
    .join('');
  return `<!doctype html><html lang="${i18n.locale}"><head><meta charset="utf-8"><title>${i18n.t('receipt.title', { id: sale.id })}</title><style>
body{font-family:Arial,sans-serif;font-size:13px;margin:16px auto;max-width:460px;padding:0 12px;color:#222}h1{font-size:16px;margin:0}table{width:100%;border-collapse:collapse;margin:12px 0}
td,th{padding:4px;border-bottom:1px solid #ddd;text-align:left}.n{text-align:right}.total{font-size:15px;font-weight:bold;text-align:right}.muted{color:#666}
</style></head><body><h1>Patas &amp; Cia — ${escapeXml(unit.name)}</h1><div class="muted">${escapeXml(unit.city)}/${escapeXml(unit.state)} · ${i18n.t('receipt.number', { id: sale.id })} · ${i18n.dateTime(sale.at)}</div>
<div>${i18n.t('receipt.seller', { name: escapeXml(row.sellerName) })}${row.customerName ? ` · ${i18n.t('receipt.customer', { name: escapeXml(row.customerName) })}` : ''}</div>
<table><thead><tr><th>${i18n.t('receipt.item')}</th><th class="n">${i18n.t('receipt.quantity')}</th><th class="n">${i18n.t('receipt.price')}</th><th class="n">${i18n.t('receipt.discount')}</th><th class="n">${i18n.t('receipt.subtotal')}</th></tr></thead><tbody>${lines}</tbody></table>
<div class="total">${i18n.t('receipt.total', { total: money(sale.total) })}</div><ul>${payments}</ul>${sale.status === 'cancelled' ? `<p><strong>${i18n.t('receipt.cancelled')}</strong></p>` : ''}
<p class="muted">${i18n.t('receipt.noFiscal')}</p></body></html>`;
}
