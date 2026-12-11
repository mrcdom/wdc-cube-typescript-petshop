/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Cash register: the picked day, the day's steps (open → receive → close) as vertical steps, the panels of
 * amounts, withdrawals and deposits, the last days; the withdrawal/deposit dialogs and the closing one
 * (wizard with a count of bills and coins).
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

/** Registers the cash register views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(CashScope, CashView);
  rv(CashWithdrawalScope, CashWithdrawalView);
  rv(CashClosingScope, CashClosingView);
}
