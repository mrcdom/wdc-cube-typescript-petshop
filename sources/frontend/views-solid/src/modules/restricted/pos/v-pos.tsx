/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * PDV: busca de item (F2), porte, atalhos de serviço, carrinho com quantidade e desconto editáveis, totais;
 * os diálogos de pagamento (com a janela de autorização) e de recibo (com impressão).
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { PosPaymentScope, PosReceiptScope, PosScope } from 'petshop-frontend-presentation/pos';
import { PosView } from './v-pos/v-pos';
import { PosPaymentView } from './v-pos/v-pos-payment';
import { PosReceiptView } from './v-pos/v-pos-receipt';
import './pos.css';

export { PosView } from './v-pos/v-pos';
export { PosPaymentView } from './v-pos/v-pos-payment';
export { PosReceiptView } from './v-pos/v-pos-receipt';

/** Registra as views do PDV. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(PosScope, PosView);
  rv(PosPaymentScope, PosPaymentView);
  rv(PosReceiptScope, PosReceiptView);
}
