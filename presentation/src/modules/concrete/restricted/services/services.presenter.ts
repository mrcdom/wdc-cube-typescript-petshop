/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/servicos`: a tabela de preços por porte (e a duração), editada célula a célula.
 * As alterações ficam pendentes (destacadas) até "Gravar", que manda a tabela de preços num lote só.
 * A categoria à mostra é parâmetro do endereço; trocar de aba não perde as pendências.
 */
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, SIZES, type AnimalSize, type Service } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { ServiceNewKeys } from './new/service-new.key';
import { ServicesApi, type ServiceCategory } from './services.api';
import { ServicesKeys } from './services.key';
import { ServicesScope } from './services.scope';
import { serviceGridRow, type ServiceCategoryId, type ServiceEdit, type ServiceField } from './services-table';

/** Tela de serviços. */
export class ServicesPresenter extends CubePresenter<RootPresenter, ServicesScope> {
  private pending = 0;
  private services: Service[] = [];
  private categories: ServiceCategory[] = [];
  private loaded = false;
  // alterações não gravadas, por serviço (sobrevivem à troca de aba)
  private edits = new Map<number, ServiceEdit>();

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(app, untracked(() => new ServicesScope()));
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ServicesKeys(this.app, intent);
    if (!(await keys.owner?.allowEntry('servicos', intent))) return false;
    keys.screen = this;
    if (initialization) {
      const scope = this.scope;
      scope.onSelectCategory = this.action(this.onSelectCategory);
      scope.onEditCell = this.action(this.onEditCell);
      scope.onSyncAdjust = (text) => untracked(() => (scope.adjustText = text));
      scope.onAdjust = this.action(this.onAdjust);
      scope.onSave = this.action(this.onSave);
      scope.onDiscard = this.action(this.onDiscard);
      scope.onNew = this.action(this.onNew);
    }
    this.scope.category = keys.category;
    if (this.loaded) this.showRows();
    else this.scope.loading = true;
    keys.parentSlot(this.scope);
    // abrir e fechar o diálogo de serviço novo passa por aqui: a tabela em mãos vale (regra 17)
    if (!this.loaded) this.afterCommit(() => this.load());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ServicesKeys(this.app, intent);
    keys.category = this.scope.category;
  }

  /** Quem incluiu um serviço avisa: recarrega (as pendências continuam). */
  refresh(): void {
    this.load();
  }

  protected async onSelectCategory(category: ServiceCategoryId | undefined): Promise<void> {
    if (category === this.scope.category) return;
    this.scope.category = category;
    this.showRows();
    this.updateHistory(); // mesmo place: a categoria é parâmetro
  }

  protected async onEditCell(id: number, field: ServiceField, value: number): Promise<void> {
    const service = this.services.find((s) => s.id === id);
    if (!service || !Number.isFinite(value)) return;
    const edit: ServiceEdit = { ...this.edits.get(id) };
    if (field === 'minutes') {
      const minutes = Math.round(value);
      if (minutes < 5 || minutes > 720) {
        this.scope.notice = 'A duração vai de 5 a 720 minutos.';
        return;
      }
      if (minutes === service.minutes) delete edit.minutes;
      else edit.minutes = minutes;
    } else {
      const cents = Math.round(value * 100);
      if (cents < 0) return;
      const prices = { ...edit.prices };
      if (cents === service.prices[field]) delete prices[field];
      else prices[field] = cents;
      if (Object.keys(prices).length) edit.prices = prices;
      else delete edit.prices;
    }
    this.setEdit(id, edit);
    this.scope.notice = undefined;
    this.showRows();
  }

  protected async onAdjust(): Promise<void> {
    const percent = this.scope.adjustPercent;
    if (percent === undefined) {
      this.scope.notice = 'Informe um reajuste entre -50% e 100%.';
      return;
    }
    for (const service of this.visible()) {
      const edit: ServiceEdit = { ...this.edits.get(service.id) };
      const prices = { ...edit.prices };
      for (const size of SIZES) {
        const base = prices[size] ?? service.prices[size];
        // arredonda para R$ 0,10, como numa tabela de balcão
        prices[size] = Math.round((base * (1 + percent / 100)) / 10) * 10;
      }
      edit.prices = prices;
      this.setEdit(service.id, edit);
    }
    this.scope.notice = `Reajuste de ${percent.toLocaleString('pt-BR')}% aplicado aos ${this.visible().length} serviços à mostra (não gravado).`;
    this.showRows();
  }

  protected async onSave(): Promise<void> {
    if (!this.edits.size) return;
    this.scope.saving = true;
    try {
      const prices: { id: number; prices: Record<AnimalSize, number> }[] = [];
      for (const [id, edit] of this.edits) {
        const service = this.services.find((s) => s.id === id)!;
        if (edit.minutes !== undefined) await ServicesApi.INSTANCE.update(id, { minutes: edit.minutes });
        if (edit.prices) prices.push({ id, prices: { ...service.prices, ...edit.prices } });
      }
      if (prices.length) await ServicesApi.INSTANCE.savePrices(prices);
      const count = this.edits.size;
      this.edits = new Map();
      this.services = await ServicesApi.INSTANCE.list();
      this.showRows();
      this.scope.notice = count === 1 ? 'Alteração de 1 serviço gravada.' : `Alterações de ${count} serviços gravadas.`;
    } catch (caught) {
      if (caught instanceof ApiError && (caught.status === 400 || caught.status === 422)) this.scope.notice = caught.message;
      else throw caught;
    } finally {
      this.scope.saving = false;
    }
  }

  protected async onDiscard(): Promise<void> {
    this.edits = new Map();
    this.scope.notice = undefined;
    this.showRows();
  }

  protected async onNew(): Promise<void> {
    await new ServiceNewKeys(this.app).flip();
  }

  private load(): void {
    const token = ++this.pending;
    this.scope.loading = true;
    void this.deliver(
      Promise.all([ServicesApi.INSTANCE.list(), ServicesApi.INSTANCE.categories()]),
      ([services, categories]) => {
        if (token !== this.pending) return;
        this.services = services;
        this.categories = categories;
        this.loaded = true;
        this.scope.tabs = [
          { id: undefined, label: `Todos (${services.length})`, color: '#0f766e' },
          ...categories.map((c) => ({
            id: c.id as ServiceCategoryId,
            label: `${c.name} (${services.filter((s) => s.category === c.id).length})`,
            color: c.color,
          })),
        ];
        this.showRows();
        this.scope.loading = false;
        this.scope.error = undefined;
      },
      (caught) => {
        if (token !== this.pending) return;
        this.scope.loading = false;
        this.scope.error = 'Não foi possível carregar os serviços.';
        this.app.unexpected('Não foi possível carregar os serviços.', caught);
      },
    );
  }

  /** As categorias conhecidas (para o diálogo de serviço novo). */
  get serviceCategories(): readonly ServiceCategory[] {
    return this.categories;
  }

  private visible(): Service[] {
    const category = this.scope.category;
    return this.services.filter((s) => !category || s.category === category);
  }

  private showRows(): void {
    const names = new Map(this.categories.map((c) => [c.id, c.name]));
    this.scope.rows = this.visible().map((s) => serviceGridRow(s, names.get(s.category) ?? s.category, this.edits.get(s.id)));
    let cells = 0;
    for (const edit of this.edits.values()) cells += (edit.minutes !== undefined ? 1 : 0) + Object.keys(edit.prices ?? {}).length;
    this.scope.pendingCount = cells;
    this.scope.pendingServices = this.edits.size;
  }

  private setEdit(id: number, edit: ServiceEdit): void {
    const edits = new Map(this.edits);
    if (edit.minutes === undefined && !edit.prices) edits.delete(id);
    else edits.set(id, edit);
    this.edits = edits;
  }
}
