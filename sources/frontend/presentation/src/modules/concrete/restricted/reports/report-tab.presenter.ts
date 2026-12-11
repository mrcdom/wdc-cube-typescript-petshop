/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O contrato das abas de Relatórios: filhos dedicados (padrão 9.2), uma por relatório. O dono (ReportsPresenter) cria
 * a ativa, solta a que sai, e delega a cada uma a sua parte de `applyParameters`/`publishParameters`. Cada aba
 * carrega o que é seu (com token e `deliver`), e não recarrega se a unidade, o período e os seus parâmetros
 * não mudaram (regra 17). Cada aba fica no seu arquivo (`*-tab.presenter.ts`); `createTab` as cria.
 */
import { ChildPresenter, Scope, untracked } from 'wdc-cube';
import type { Period } from '../../../../components/period-picker/period';
import { type ReportTabScope } from './report-tab.scope';
import type { ReportsKeys } from './reports.key';
import type { ReportsPresenter } from './reports.presenter';

/** Unidade, período e o dia de hoje (de onde os períodos contam): o contexto que o dono passa a toda aba. */
export interface TabContext {
  unit: number;
  period: Period;
  day: string;
}

/** O contrato da aba com o dono (padrão 9.1). */
export abstract class ReportTabPresenter<S extends ReportTabScope = ReportTabScope> extends ChildPresenter<ReportsPresenter, S> {
  /** Token das cargas (regra 6). */
  private pending = 0;
  /** Assinatura do que está carregado (no diário: um flip que falha a devolve). */
  private readonly loaded: (value?: string) => string;
  /** Contexto atual (no diário). */
  protected readonly context: (value?: TabContext) => TabContext;

  protected constructor(owner: ReportsPresenter, create: () => S) {
    // new object: outside the flip journal (NEW_SCOPE_NOTE in modules/links.ts)
    super(owner, untracked(create));
    untracked(() => {
      this.scope.onRetry = this.action(async () => this.reload());
      this.bind(this.scope);
    });
    this.loaded = Scope.property(this.scope, '');
    this.context = Scope.property<TabContext>(this.scope, { unit: 0, period: '30d', day: '' });
  }

  /** Estabelece (ou restabelece) o estado da aba a partir do endereço; a carga vai depois do commit. */
  applyParameters(keys: ReportsKeys, context: TabContext): void {
    this.context(context);
    this.readParameters(keys);
    if (this.signature() === this.loaded()) return;
    this.markLoading();
    this.afterCommit(() => this.load());
  }

  /** Escreve a identidade mínima da aba. */
  publishParameters(_keys: ReportsKeys): void {}

  /** Nada a soltar além do token: uma resposta de uma aba solta é descartada pelo `deliver`. */
  override release(): void {
    this.pending++;
    super.release();
  }

  /** Liga as ações próprias (uma vez, na criação). */
  protected bind(_scope: S): void {}

  /** Lê os parâmetros da aba. */
  protected readParameters(_keys: ReportsKeys): void {}

  /** O que identifica os dados em mãos (o padrão: unidade, período e dia). */
  protected signature(): string {
    const { unit, period, day } = this.context();
    return `${unit}|${period}|${day}`;
  }

  /** Pede os dados. */
  protected abstract fetch(context: TabContext): Promise<unknown>;

  /** Desenha os dados que chegaram. */
  protected abstract fill(data: unknown): void;

  /** Dentro de uma ação: marca e pede de novo. */
  protected reload(): void {
    this.markLoading();
    void this.load();
  }

  private markLoading(): void {
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
  }

  private async load(): Promise<void> {
    const token = ++this.pending;
    await this.deliver(
      this.fetch(this.context()),
      (data) => {
        if (token !== this.pending) return;
        this.fill(data);
        this.scope.loading = false;
        this.scope.ready = true;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = caught instanceof Error ? caught.message : String(caught);
        this.loaded('');
      },
    );
  }
}
