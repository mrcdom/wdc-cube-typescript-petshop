/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Seletor de período na forma mínima (padrão 9.4): o período é estado do DONO, que o lê do endereço,
 * publica e chama `show` para o seletor desenhar. A escolha do usuário volta ao dono por `onChange`,
 * dentro da ação do seletor; o dono muda o próprio estado, chama `show` e `updateHistory`.
 */
import { ChildPresenter, untracked, type IChildOwner } from 'wdc-cube';
import type { OwnerHandler } from '../owner-handler';
import { isPeriod, PERIOD_LABELS, PERIODS, type Period } from './period';
import { PeriodPickerScope } from './period-picker.scope';

/** Seletor de período. */
export class PeriodPickerPresenter extends ChildPresenter<IChildOwner, PeriodPickerScope> {
  /**
   * @param owner - Quem hospeda: o seletor redesenha no ciclo dele e é liberado com ele.
   * @param onChange - Avisada com a escolha do usuário (um período aceito e diferente do atual); o dono
   *   decide. Roda na ação do seletor (`OwnerHandler`).
   * @param allowed - Os períodos que o dono aceita (por padrão, todos).
   */
  constructor(
    owner: IChildOwner,
    private readonly onChange: OwnerHandler<[Period]>,
    private readonly allowed: readonly Period[] = PERIODS,
  ) {
    // objeto novo: fora do diário do flip (ver NEW_SCOPE_NOTE em modules/links.ts)
    super(
      owner,
      untracked(() => new PeriodPickerScope()),
    );
    untracked(() => {
      if (allowed !== PERIODS) this.scope.options = allowed.map((code) => ({ code, label: PERIOD_LABELS[code] }));
      this.scope.onPick = this.action(this.onPick);
    });
  }

  /** Mostra o período; o mesmo valor não muda nada (evita redesenho em ciclo). */
  show(period: string, label: string = isPeriod(period) ? PERIOD_LABELS[period] : period): void {
    if (this.scope.period === period && this.scope.label === label) return;
    this.scope.period = period;
    this.scope.label = label;
  }

  protected async onPick(period: string): Promise<void> {
    if (isPeriod(period) && this.allowed.includes(period) && period !== this.scope.period) await this.onChange(period);
  }
}
