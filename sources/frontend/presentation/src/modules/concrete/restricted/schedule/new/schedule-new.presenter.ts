/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/schedule/new` (Novo agendamento): assistente tutor → pet → serviços → horário
 * livre → confirmação. Os ids escolhidos e o passo vão ao endereço (o rascunho sobrevive ao F5; o
 * texto das observações, não). Gravar avisa a agenda (`refresh`) e volta a ela no dia agendado; um
 * horário tomado nesse meio-tempo (409) volta ao passo dos horários, recarregados.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError } from '../../../../../domain/index';
import { Clock } from '../../../../../infra/index';
import type { RootPresenter } from '../../../../root.presenter';
import { ScheduleKeys } from '../schedule.key';
import type { SchedulePresenter } from '../schedule.presenter';
import { BOOKERS } from '../schedule-board';
import { ScheduleNewKeys } from './schedule-new.key';
import { ScheduleNewScope } from './schedule-new.scope';
import { customerOptionOf, reachOf } from './schedule-new-choices';
import { writeCustomer, writeProfessionals, writeServices, writeSlots } from './schedule-new-writer';
import { ScheduleNewData, type NewVisitFetched } from './schedule-new-data';
import { NewVisitCache } from './schedule-new-cache';

/** Diálogo novo agendamento. */
export class ScheduleNewPresenter extends CubePresenter<RootPresenter, ScheduleNewScope> {
  /** A field, not only in the keys: read from the keys in applyParameters, but release() needs it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: SchedulePresenter | undefined;
  private pending = 0;
  private searches = 0;
  /**
   * Acesso à API. Quem muda o scope é este presenter: `ScheduleNewData`, `NewVisitCache` e `schedule-new-choices`
   * devolvem valores; `schedule-new-writer` recebe dele o scope, explicitamente e na vez dele.
   */
  private readonly api = new ScheduleNewData();
  /** O que já está em mãos (marcado só na entrega). */
  private readonly cache = new NewVisitCache();
  /** Cancels the subscription to the day turnover. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ScheduleNewScope()),
    );
  }

  override release(): void {
    // without this, the dialog stays drawn after leaving the path (rule 12); but only if the slot
    // is still its own: from one dialog to another, the new one already holds it when this one leaves (see modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    this.stopWatchingDay();
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ScheduleNewKeys(this.app, intent);
    // on every call: the level above decides the slot (rule 1)
    this.dialogSlot = keys.dialogSlot;
    this.screen = keys.screen;
    const profile = this.app.session?.user.profile;
    if (!profile || !BOOKERS.includes(profile)) {
      // perfil que não agenda: fica a agenda, com o que o endereço trouxe dela
      await this.app.flipToIntent(intent.redirect(ScheduleKeys.place));
      return false;
    }
    if (initialization) {
      this.scope.onClose = this.action(this.onClose);
      this.scope.onStep = this.action(this.onStep);
      this.scope.onPickCustomer = this.action(this.onPickCustomer);
      this.scope.onPickPet = this.action(this.onPickPet);
      this.scope.onPickServices = this.action(this.onPickServices);
      this.scope.onPickDate = this.action(this.onPickDate);
      this.scope.onPickProfessional = this.action(this.onPickProfessional);
      this.scope.onPickSlot = this.action(this.onPickSlot);
      this.scope.onConfirm = this.action(this.onConfirm);
      this.scope.onSyncFromTime = (text) =>
        untracked(() => {
          this.scope.fromTime = text;
          writeSlots(this.scope, this.cache.slots);
        });
      this.scope.onSyncNotes = (text) => untracked(() => (this.scope.notes = text));
      this.scope.findCustomers = (text) => this.findCustomers(text);
      // the signature does not come back on a failed flip: it waits for the commit (rule 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
    }
    // "hoje" (o limite das datas) é relido a cada passada
    this.scope.today = Clock.INSTANCE.today();
    const today = this.scope.today;
    this.scope.customer = keys.customer;
    this.scope.pet = keys.customer ? keys.pet : undefined;
    this.scope.services = keys.services;
    this.scope.start = keys.start && keys.start.slice(0, 10) >= today ? keys.start : undefined;
    this.scope.professional = this.scope.start ? keys.slotProfessional : undefined;
    // o nome segue o horário do endereço (Voltar do navegador volta a outro horário já escolhido)
    this.scope.professionalName = this.cache.slotOf(this.scope.start, this.scope.professional)?.professionalName ?? '';
    const date = this.scope.start?.slice(0, 10) ?? keys.slotDate ?? this.defaultDate();
    this.scope.date = date < today ? today : date;
    // os serviços (e o pet) do endereço podem ter mudado: preços e equipes de novo, antes do passo
    writeServices(this.scope, this.cache.catalog);
    this.reach(keys.step);
    this.dialogSlot(this.scope);
    this.afterCommit(() => this.ensureLoaded());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ScheduleNewKeys(this.app, intent);
    keys.step = this.scope.step;
    keys.customer = this.scope.customer;
    keys.pet = this.scope.pet;
    keys.services = this.scope.services;
    keys.start = this.scope.start;
    keys.slotProfessional = this.scope.professional;
    // a data dos horários só vai ao endereço quando não é a do horário escolhido nem a da agenda
    keys.slotDate = !this.scope.start && this.scope.date !== this.defaultDate() ? this.scope.date : undefined;
  }

  /**
   * O dia virou com o diálogo aberto: é uma edição, então nada se recarrega sozinho; só o limite das datas
   * passa ao dia novo (a escolha de data e a confirmação o conferem, e a API recusa horário no passado).
   */
  protected async onNewDay(today: string): Promise<void> {
    this.scope.today = today;
  }

  /** A data que a agenda mostra (ou hoje). */
  private defaultDate(): string {
    const date = this.screen?.suggestion.date ?? this.scope.today;
    return date < this.scope.today ? this.scope.today : date;
  }

  // :: Actions

  /** Volta à agenda como ela está; cancelar não muda dados, então não avisa ninguém. */
  protected async onClose(): Promise<void> {
    await new ScheduleKeys(this.app).flip();
  }

  protected async onStep(step: number): Promise<void> {
    if (step < 1 || step > this.scope.reachable || step === this.scope.step) return;
    this.scope.step = step;
    this.follow();
  }

  protected async onPickCustomer(id: number): Promise<void> {
    if (id <= 0) return;
    if (id !== this.scope.customer) {
      this.scope.customer = id;
      this.scope.customerInfo = undefined;
      this.scope.pets = [];
      this.scope.pet = undefined;
      this.clearSlot();
    }
    this.reach(2);
    this.follow();
  }

  protected async onPickPet(id: number): Promise<void> {
    if (!this.scope.pets.some((pet) => pet.id === id)) return;
    this.scope.pet = id;
    writeServices(this.scope, this.cache.catalog);
    this.reach(3);
    this.follow();
  }

  protected async onPickServices(ids: number[]): Promise<void> {
    const known = new Set(this.scope.serviceChoices.map((s) => s.id));
    const services = ids.filter((id) => known.has(id));
    if (services.join() === this.scope.services.join()) return;
    this.scope.services = services;
    this.clearSlot();
    // a regra "uma equipe só" vale já: sem isso, o aviso de antes trava (ou libera) o passo seguinte
    writeServices(this.scope, this.cache.catalog);
    this.reach(this.scope.step);
    this.follow();
  }

  protected async onPickDate(iso: string): Promise<void> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || iso === this.scope.date) return;
    if (iso < this.scope.today) {
      this.scope.slotsNote = t('schedule.new.pickFuture');
      return;
    }
    this.scope.date = iso;
    this.clearSlot();
    this.reach(this.scope.step);
    this.follow();
  }

  protected async onPickProfessional(index: number): Promise<void> {
    this.scope.professionalFilter = index >= 0 && index < this.scope.professionalChoices.length ? index : 0;
    writeSlots(this.scope, this.cache.slots);
  }

  protected async onPickSlot(professionalId: number, start: string): Promise<void> {
    const slot = this.cache.slotOf(start, professionalId);
    if (!slot) return;
    this.scope.start = slot.start;
    this.scope.professional = slot.professionalId;
    this.scope.professionalName = slot.professionalName;
    this.scope.error = '';
    this.reach(5);
    this.follow();
  }

  protected async onConfirm(): Promise<void> {
    const { customer, pet, services, start, professional } = this.scope;
    const unitId = this.screen ? this.unitId() : undefined;
    if (!this.scope.canConfirm || !customer || !pet || !start || !professional || !unitId) return;
    this.scope.saving = true;
    this.scope.error = '';
    try {
      await this.api.create({ unitId, petId: pet, serviceIds: services, professionalId: professional, start, notes: this.scope.notes.trim() });
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status < 400 || caught.status >= 500) throw caught;
      this.scope.error = caught.message;
      if (caught.status === 409) {
        // o horário foi tomado nesse meio-tempo: de volta aos horários, recarregados
        this.clearSlot();
        this.cache.forgetSlots();
        this.reach(4);
        this.follow();
      }
      return;
    } finally {
      this.scope.saving = false;
    }
    // quem mudou os dados avisa a dona da lista (regra 17); e volta à agenda no dia agendado
    this.screen?.refresh();
    const keys = new ScheduleKeys(this.app);
    keys.date = start.slice(0, 10) === this.scope.today ? undefined : start.slice(0, 10);
    await keys.flip();
  }

  /** Mesmo place: estado + endereço, sem flip (regra 7); o que falta vem em paralelo. */
  private follow(): void {
    this.updateHistory();
    this.ensureLoaded();
  }

  private clearSlot(): void {
    this.scope.start = undefined;
    this.scope.professional = undefined;
    this.scope.professionalName = '';
  }

  /** Recalcula até onde se pode ir e põe o passo no pedido, sem passar dele. */
  private reach(step: number): void {
    const { reachable, step: reached } = reachOf(this.scope, step);
    this.scope.reachable = reachable;
    this.scope.step = reached;
  }

  private unitId(): number | undefined {
    return this.screen?.unit;
  }

  // :: Consultas

  private async findCustomers(text: string): Promise<{ id: number; label: string }[]> {
    const search = text.trim();
    const token = ++this.searches;
    let items;
    try {
      items = await this.api.searchCustomers(search);
    } catch (caught) {
      // a busca é só uma consulta da combo: falhou, a lista fica vazia e o motivo vai ao aviso
      if (token === this.searches) this.app.unexpected(t('schedule.new.searchFailed'), caught);
      return [];
    }
    if (token !== this.searches) return [];
    return items.map(customerOptionOf);
  }

  // :: Loading

  /** Busca o que falta para o que está escolhido; a resposta toma a sua vez (regra 19). */
  private ensureLoaded(): void {
    const s = this.scope;
    const needs = this.cache.needs({ customer: s.customer, reachable: s.reachable, date: s.date, services: s.services, unitId: this.unitId() });
    if (!needs) return;

    const token = ++this.pending;
    s.loading = needs.catalog || needs.customer !== undefined;
    if (needs.slots) {
      s.slotsLoading = true;
      s.slotsNote = '';
    }
    void this.deliver(
      this.api.fetch(needs),
      (data) => {
        if (token !== this.pending) return;
        s.loading = false;
        s.slotsLoading = false;
        this.receive(data);
      },
      (caught) => {
        if (token !== this.pending) return;
        s.loading = false;
        s.slotsLoading = false;
        s.slotsNote = caught instanceof ApiError ? caught.message : t('schedule.new.slotsFailed');
      },
    );
  }

  private receive(data: NewVisitFetched): void {
    const s = this.scope;
    const before = [s.step, s.customer, s.pet, s.services.join(), s.start].join('|');
    this.cache.accept(data);
    if (data.customer) {
      writeCustomer(s, data.customer);
    }
    writeServices(this.scope, this.cache.catalog);
    if (data.slots) {
      writeProfessionals(this.scope, this.cache.slots);
      writeSlots(this.scope, this.cache.slots);
      const chosen = this.cache.slotOf(s.start, s.professional);
      if (s.start && !chosen) this.clearSlot();
      s.professionalName = chosen?.professionalName ?? '';
    }
    this.reach(s.step);
    // o que o endereço trouxe e não vale mais sai dele
    if ([s.step, s.customer, s.pet, s.services.join(), s.start].join('|') !== before) this.updateHistory();
    // a escolha recém-validada pode pedir os horários
    this.ensureLoaded();
  }
}
