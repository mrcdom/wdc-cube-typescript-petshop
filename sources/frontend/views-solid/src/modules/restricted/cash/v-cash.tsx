/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Caixa: o dia escolhido, os passos do dia (abrir → receber → fechar) como passos verticais, os quadros de
 * valores, sangrias e suprimentos, os últimos dias; os diálogos de sangria/suprimento e do fechamento
 * (assistente com contagem de cédulas e moedas).
 */
import type { ViewFactory } from 'wdc-cube-solid';
import { CashClosingScope, CashScope, CashWithdrawalScope } from 'petshop-frontend-presentation/cash';
import { CashView } from './v-cash/v-cash';
import { CashWithdrawalView } from './v-cash/v-cash-withdrawal';
import { CashClosingView } from './v-cash/v-cash-closing';
import './cash.css';

export { CashView } from './v-cash/v-cash';
export { CashWithdrawalView } from './v-cash/v-cash-withdrawal';
export { CashClosingView } from './v-cash/v-cash-closing';

/** Registra as views do caixa. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(CashScope, CashView);
  rv(CashWithdrawalScope, CashWithdrawalView);
  rv(CashClosingScope, CashClosingView);
}
