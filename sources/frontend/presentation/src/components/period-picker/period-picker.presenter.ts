/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Period picker in the minimal shape (pattern 9.4): the period is the OWNER's state, which reads it from the address,
 * publishes it and calls `show` for the picker to draw. The user's choice goes back to the owner through `onChange`,
 * inside the picker's action; the owner changes its own state, calls `show` and `updateHistory`.
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import type { OwnerHandler } from '../owner-handler';
import { isPeriod, PERIOD_LABELS, PERIODS, type Period } from './period';
import { PeriodPickerScope } from './period-picker.scope';

/** Period picker. */
export class PeriodPickerPresenter extends ChildPresenter<IChildOwner, PeriodPickerScope> {
  /**
   * @param owner - The host: the picker redraws in its cycle and is released with it.
   * @param onChange - Notified with the user's choice (an accepted period different from the current one); the owner
   *   decides. Runs in the picker's action (`OwnerHandler`).
   * @param allowed - The periods the owner accepts (by default, all of them).
   */
  constructor(
    owner: IChildOwner,
    private readonly onChange: OwnerHandler<[Period]>,
    private readonly allowed: readonly Period[] = PERIODS,
  ) {
    // new object: outside the flip journal (see NEW_SCOPE_NOTE in modules/links.ts)
    super(
      owner,
      untracked(() => new PeriodPickerScope()),
    );
    untracked(() => {
      if (allowed !== PERIODS) this.scope.options = allowed.map((code) => ({ code, label: PERIOD_LABELS[code] }));
      this.scope.onPick = this.action(this.onPick);
    });
  }

  /** Shows the period; the same value changes nothing (avoids a redraw loop). */
  show(period: string, label: string = isPeriod(period) ? PERIOD_LABELS[period] : period): void {
    if (this.scope.period === period && this.scope.label === label) return;
    this.scope.period = period;
    this.scope.label = label;
  }

  protected async onPick(period: string): Promise<void> {
    if (isPeriod(period) && this.allowed.includes(period) && period !== this.scope.period) await this.onChange(period);
  }
}
