/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O contrato das seções das Configurações: filhos dedicados (padrão 9.2), todas vivas depois da primeira visita (o
 * deck guarda o que foi digitado ao voltar a uma seção). Nenhuma tem parâmetro próprio: a seção ativa é do dono.
 * Cada seção fica no seu arquivo (`*-section.presenter.ts`); `createSection` as cria.
 */
import { ChildPresenter, Scope, untracked } from 'wdc-cube';
import { type SettingsSectionScope } from './section.scope';
import type { SettingsPresenter } from './settings.presenter';

export const message = (caught: unknown) => (caught instanceof Error ? caught.message : String(caught));

/** O contrato da seção com o dono. */
export abstract class SectionPresenter<S extends SettingsSectionScope = SettingsSectionScope> extends ChildPresenter<SettingsPresenter, S> {
  protected pending = 0;
  /** Assinatura do que está em mãos (a unidade, para as seções que dependem dela); no diário (regra 18). */
  private readonly loaded: (value?: string) => string;

  protected constructor(owner: SettingsPresenter, create: () => S) {
    // new object: outside the flip journal (NEW_SCOPE_NOTE in modules/links.ts)
    super(owner, untracked(create));
    untracked(() => {
      this.scope.onRetry = this.action(async () => this.reload());
      this.bind(this.scope);
    });
    this.loaded = Scope.property(this.scope, '');
  }

  /** A seção passou a ser a ativa (ou o dono passou pelo caminho): carrega o que falta, depois do commit. */
  activate(): void {
    if (this.signature() === this.loaded()) return;
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
    this.afterCommit(() => this.load());
  }

  /** Recarrega (quem mudou os dados chama). */
  reload(): void {
    this.loaded(this.signature());
    this.scope.loading = true;
    this.scope.error = '';
    void this.load();
  }

  override release(): void {
    this.pending++;
    super.release();
  }

  protected bind(_scope: S): void {}

  protected signature(): string {
    return String(this.owner.unitId);
  }

  protected abstract fetch(): Promise<unknown>;

  protected abstract fill(data: unknown): void;

  protected say(text: string, error = false): void {
    this.scope.message = text;
    this.scope.messageIsError = error;
  }

  private async load(): Promise<void> {
    const token = ++this.pending;
    await this.deliver(
      this.fetch(),
      (data) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.ready = true;
        this.fill(data);
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = message(caught);
        this.loaded('');
      },
    );
  }
}
