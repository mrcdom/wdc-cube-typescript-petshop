/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Superfície pública da área `cash` (subcaminho do pacote).
 */
export { CashKeys } from './cash.key';
export { CashPresenter } from './cash.presenter';
export { cashDaySteps, CashScope, type CashDayStep } from './cash.scope';
export { registersOf } from './cash.presenter';
export type { CashMovement, CashMovementKind, CashSummary } from 'petshop-shared-api';
export type { CashStatus, HistoryLine, MethodLine, MovementLine } from './cash-lines';
export { CashClosingKeys } from './closing/cash-closing.key';
export { CashClosingPresenter } from './closing/cash-closing.presenter';
export { CashClosingScope, CLOSING_STEP_COUNT, closingSteps, DENOMINATIONS } from './closing/cash-closing.scope';
export { CashWithdrawalKeys } from './withdrawal/cash-withdrawal.key';
export { CashWithdrawalPresenter } from './withdrawal/cash-withdrawal.presenter';
export { CashWithdrawalScope, MOVEMENT_NOTE_MAX } from './withdrawal/cash-withdrawal.scope';
