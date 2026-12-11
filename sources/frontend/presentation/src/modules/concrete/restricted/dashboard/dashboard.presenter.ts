/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/dashboard` (Painel): cartões empilhados pelo leitor (padrão 9.3; quais e em que ordem
 * vão no endereço, então um link abre igual), o seletor de período (componente, padrão 9.4) e a carga dos
 * indicadores, num pedido só, entregue a cada cartão.
 */
import { CubePresenter, Scope, untracked, type FlipIntent } from 'wdc-cube';
import { PeriodPickerPresenter } from '../../../../components/period-picker/period-picker.presenter';
import type { Period } from '../../../../components/period-picker/period';
import { DashboardGet } from 'petshop-shared-api';
import type { DashboardData } from 'petshop-shared-api';
import { apiSession, apiUrl, Clock } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import { createCard, type DashboardCard } from './card.presenter';
import { CARD_IDS, CARD_LABELS, DEFAULT_CARDS, type CardId } from './cards';
import { DashboardKeys } from './dashboard.key';
import { DashboardScope } from './dashboard.scope';

/** Um cartão vivo na pilha. */
interface StackEntry {
  id: CardId;
  card: DashboardCard;
}

/** Tela painel. */
export class DashboardPresenter extends CubePresenter<RootPresenter, DashboardScope> {
  /** Token das cargas (regra 6): só cresce, fica fora do diário. */
  private pending = 0;
  private picker!: PeriodPickerPresenter;

  // Estado que o flip muda, no diário (regra 18): um flip que falha devolve a pilha e a assinatura.
  /** Os cartões vivos, na ordem (trocado, nunca mudado no lugar). */
  private readonly stack = Scope.property(this.scope, [] as StackEntry[]);
  /** Período mostrado. */
  private readonly period = Scope.property<Period>(this.scope, '30d');
  /** Unidade mostrada (a da casca). */
  private readonly unit = Scope.property(this.scope, 0);
  /** O dia de hoje: os períodos contam a partir dele (a virada do dia muda os dados). */
  private readonly day = Scope.property(this.scope, '');
  /** Assinatura do que está carregado (ou pedido): unidade, período e dia (regra 17). */
  private readonly loaded = Scope.property(this.scope, '');
  /** Cancels the subscription to the day turnover. */
  private stopWatchingDay = () => {};

  /** Os últimos dados (para um cartão acrescentado depois da carga). */
  private data: DashboardData | undefined;

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new DashboardScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new DashboardKeys(this.app, intent);
    // em toda chamada: quem decide quem é a casca (e o slot, usado direto das keys) é o nível de cima (regra 1)
    const shell = keys.owner;
    if (!shell || !(await shell.allowEntry('dashboard', intent))) return false;

    if (initialization) {
      this.picker = new PeriodPickerPresenter(this, (period) => this.onPeriod(period));
      this.scope.periodPicker = this.picker.scope;
      this.scope.onAddCard = this.action(this.onAddCard);
      this.scope.onResetCards = this.action(this.onResetCards);
      this.scope.onRetry = this.action(this.onRetry);
      // the signature does not come back on a failed flip: it waits for the commit (rule 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
    }

    this.day(Clock.INSTANCE.today()); // reread on every pass: after midnight, the next trip reloads
    this.period(keys.period);
    this.picker.show(keys.period);
    this.unit(shell.unitId);
    this.arrange(keys.cards);
    keys.parentSlot(this.scope);

    // passar pelo caminho não é recarregar (regra 17): só se a unidade ou o período mudaram
    if (this.signature() !== this.loaded()) {
      this.markLoading();
      // a carga começa depois do commit; o flip termina já (regras 1 e 15)
      this.afterCommit(() => this.load());
    }
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new DashboardKeys(this.app, intent);
    keys.period = this.period();
    keys.cards = this.stack().map((entry) => entry.id);
  }

  override release(): void {
    this.stopWatchingDay();
    // os cartões (ChildPresenter) são liberados com o dono
    super.release();
  }

  /** Endereço de uma imagem da API (`img/banner/1.svg`). */
  imageUrl(path: string): string {
    return apiUrl(path);
  }

  // :: Actions

  protected async onPeriod(period: Period): Promise<void> {
    this.period(period);
    this.picker.show(period);
    this.updateHistory(); // same place: state + updateHistory (rule 7)
    this.reload();
  }

  /** O dia virou com o painel aberto: os números de "hoje" e dos períodos são de outro dia. */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== DashboardKeys.place) return;
    this.day(today);
    if (this.signature() !== this.loaded()) this.reload();
  }

  protected async onAddCard(id: string): Promise<void> {
    const card = CARD_IDS.find((known) => known === id);
    if (!card || this.stack().some((entry) => entry.id === card)) return;
    this.arrange([...this.ids(), card]);
    this.updateHistory();
  }

  protected async onResetCards(): Promise<void> {
    this.arrange([...DEFAULT_CARDS]);
    this.updateHistory();
  }

  protected async onRetry(): Promise<void> {
    this.reload();
  }

  private async move(id: CardId, delta: -1 | 1): Promise<void> {
    const ids = this.ids();
    const from = ids.indexOf(id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    this.arrange(ids);
    this.updateHistory();
  }

  private async remove(id: CardId): Promise<void> {
    this.arrange(this.ids().filter((other) => other !== id));
    this.updateHistory();
  }

  // :: Pilha (padrão 9.3)

  private ids(): CardId[] {
    return this.stack().map((entry) => entry.id);
  }

  /** Reaproveita os que ficam, cria os que entram, solta os que saem (depois do commit) e publica. */
  private arrange(wanted: CardId[]): void {
    const current = this.stack();
    for (const entry of current) {
      if (!wanted.includes(entry.id)) this.afterCommit(() => entry.card.release());
    }
    const next = wanted.map((id) => current.find((entry) => entry.id === id) ?? { id, card: this.newCard(id) });
    this.stack(next);
    next.forEach((entry, index) => {
      entry.card.scope.first = index === 0;
      entry.card.scope.last = index === next.length - 1;
    });
    const cards = next.map((entry) => entry.card.scope);
    if (!sameList(cards, this.scope.cards)) this.scope.cards = cards;
    const hidden = CARD_IDS.filter((id) => !wanted.includes(id)).map((id) => ({ id, label: CARD_LABELS[id] }));
    if (
      !sameList(
        hidden.map((h) => h.id),
        this.scope.hidden.map((h) => h.id),
      )
    )
      this.scope.hidden = hidden;
    this.scope.isDefault = sameList(wanted, DEFAULT_CARDS);
  }

  private newCard(id: CardId): DashboardCard {
    const card = createCard(id, this);
    // as ações de arrumar são do dono; ligadas uma vez por cartão (regra 2), fora do diário (objeto novo)
    untracked(() => {
      card.scope.onMoveUp = this.action(() => this.move(id, -1));
      card.scope.onMoveDown = this.action(() => this.move(id, 1));
      card.scope.onRemove = this.action(() => this.remove(id));
      if (this.data && this.signature() === this.loaded() && !this.scope.loading) card.show(this.data, this.period());
    });
    return card;
  }

  // :: Loading

  private signature(): string {
    return `${this.unit()}|${this.period()}|${this.day()}`;
  }

  private markLoading(): void {
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
  }

  /** Dentro de uma ação: marca e pede (a resposta chega por `deliver`, num turno próprio). */
  private reload(): void {
    this.markLoading();
    void this.load();
  }

  private async load(): Promise<void> {
    const token = ++this.pending;
    const period = this.period();
    await this.deliver(
      new DashboardGet()
        .unit(this.unit())
        .period(period)
        .run(apiSession())
        .then(({ dashboard }) => dashboard),
      (data) => {
        if (token !== this.pending) return; // perdeu a corrida (regra 6)
        this.data = data;
        this.scope.loading = false;
        this.scope.date = data.date;
        for (const entry of this.stack()) entry.card.show(data, period);
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        // a falha fica no painel (com "tentar de novo"), e a assinatura volta: outra passada recarrega
        this.scope.error = caught instanceof Error ? caught.message : String(caught);
        this.loaded('');
      },
    );
  }
}

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, i) => item === b[i]);
}
