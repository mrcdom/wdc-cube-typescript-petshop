/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope do seletor de período (componente sem place; painel, vendas, relatórios, caixa).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { PERIOD_LABELS, PERIODS, type Period } from './period';

/** Uma opção do seletor. */
export interface PeriodOption {
  /** Código. */
  code: Period;
  /** Nome. */
  label: string;
}

/** As opções, na ordem (as mesmas para todo dono), no idioma atual. */
const options = (): readonly PeriodOption[] => PERIODS.map((code) => ({ code, label: PERIOD_LABELS[code] }));

/** Seletor de período. */
@Observable
export class PeriodPickerScope extends Scope {
  /** Código do período mostrado. */
  @observe() period = '';
  /** Texto do período, para leitura. */
  @observe() label = '';
  /** Título sobre a caixa (o dono decide; vazio = sem título). */
  @observe() caption = '';
  /** Os períodos que o dono aceita (por padrão, todos). */
  @observe() options: readonly PeriodOption[] = options();

  /** Escolha do usuário (o código). */
  onPick = Scope.ASYNC_ACTION_STRING;

  /** Posição do período mostrado em `options` (o seletor trabalha por posição). */
  get index(): number {
    return this.options.findIndex((option) => option.code === this.period);
  }
}
