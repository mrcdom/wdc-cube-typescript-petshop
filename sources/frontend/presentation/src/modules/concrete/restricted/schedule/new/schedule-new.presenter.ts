/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/agenda/novo` (Novo agendamento): assistente tutor → pet → serviços → horário
 * livre → confirmação. Os ids escolhidos e o passo vão ao endereço (o rascunho sobrevive ao F5; o
 * texto das observações, não). Gravar avisa a agenda (`refresh`) e volta a ela no dia agendado; um
 * horário tomado nesse meio-tempo (409) volta ao passo dos horários, recarregados.
 */
import { t } from '../../../../../i18n/i18n';
import { CubePresenter, NOOP_VOID, untracked, type FlipIntent, type ScopeSlot } from 'wdc-cube';
import { ApiError, formatMoney, formatPhone, type Profile, type Service } from '../../../../../domain/index';
import { apiSession, apiUrl, Clock } from '../../../../../infra/index';
import { CustomerGet, CustomerPetQuery, CustomerQuery, FreeSlotQuery, ServiceCategoryQuery, ServiceQuery, VisitCreate } from 'petshop-shared-api';
import type { RootPresenter } from '../../../../root.presenter';
import { type CustomerHit, type FreeSlot, type PetHit, type ServiceCategory } from '../schedule-query';
import { ScheduleKeys } from '../schedule.key';
import type { SchedulePresenter } from '../schedule.presenter';
import { durationLabel, minutesOf, SERVICE_TEAMS, TEAM_LABELS } from '../schedule-time';
import { NEW_VISIT_STEPS, ScheduleNewKeys } from './schedule-new.key';
import { ScheduleNewScope, type ServiceChoice, type SlotGroup } from './schedule-new.scope';

/** Perfis que agendam (a API recusa os demais). */
const BOOKERS: readonly Profile[] = ['gerente', 'recepcao', 'veterinario'];

/** O que uma carga traz (só o que faltava). */
interface Fetched {
  catalog?: { services: Service[]; categories: ServiceCategory[] };
  customer?: { id: number; info: CustomerHit | undefined; pets: PetHit[] };
  slots?: { signature: string; list: FreeSlot[] };
}

/** "09:30", "0930" ou "930" em minutos; `undefined` se não for hora. */
function parseTime(text: string): number | undefined {
  const digits = text.replace(/\D/g, '');
  if (digits.length < 3) return undefined;
  const value = digits.padStart(4, '0').slice(0, 4);
  const hours = Number(value.slice(0, 2));
  const minutes = Number(value.slice(2));
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : undefined;
}

/** Diálogo novo agendamento. */
export class ScheduleNewPresenter extends CubePresenter<RootPresenter, ScheduleNewScope> {
  /** Campo, e não só das keys: lido das keys em applyParameters, mas o release() precisa dele para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;
  private screen: SchedulePresenter | undefined;
  private pending = 0;
  private searches = 0;
  /** O que já está em mãos (marcado só na entrega). */
  private catalog: { services: Service[]; categories: ServiceCategory[] } | undefined;
  private customerFor = 0;
  private slotsFor = '';
  private slots: FreeSlot[] = [];
  /** Cancela a assinatura da virada do dia. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new ScheduleNewScope()),
    );
  }

  override release(): void {
    // sem isso, o diálogo continua desenhado depois de sair do caminho (regra 12); mas só se o slot
    // ainda é dele: de um diálogo a outro, o novo já o ocupa quando este sai (ver modules/links.ts)
    if (this.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    this.stopWatchingDay();
    super.release();
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ScheduleNewKeys(this.app, intent);
    // em toda chamada: quem decide o slot é o nível de cima (regra 1)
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
          this.showSlots();
        });
      this.scope.onSyncNotes = (text) => untracked(() => (this.scope.notes = text));
      this.scope.findCustomers = (text) => this.findCustomers(text);
      // a assinatura não volta num flip que falha: espera o commit (regra 18)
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
    this.scope.professionalName = this.slotOf(this.scope.start, this.scope.professional)?.professionalName ?? '';
    const date = this.scope.start?.slice(0, 10) ?? keys.slotDate ?? this.defaultDate();
    this.scope.date = date < today ? today : date;
    // os serviços (e o pet) do endereço podem ter mudado: preços e equipes de novo, antes do passo
    this.showServices();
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

  // :: Ações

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
    this.showServices();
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
    this.showServices();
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
    this.showSlots();
  }

  protected async onPickSlot(professionalId: number, start: string): Promise<void> {
    const slot = this.slotOf(start, professionalId);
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
      await new VisitCreate()
        .fields({ unitId, petId: pet, serviceIds: services, professionalId: professional, start, notes: this.scope.notes.trim() })
        .run(apiSession());
    } catch (caught) {
      if (!(caught instanceof ApiError) || caught.status < 400 || caught.status >= 500) throw caught;
      this.scope.error = caught.message;
      if (caught.status === 409) {
        // o horário foi tomado nesse meio-tempo: de volta aos horários, recarregados
        this.clearSlot();
        this.slotsFor = '';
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
    const s = this.scope;
    let reachable = 1;
    if (s.customer) reachable = 2;
    if (reachable === 2 && s.pet) reachable = 3;
    if (reachable === 3 && s.services.length && !s.servicesError) reachable = 4;
    if (reachable === 4 && s.start && s.professional) reachable = 5;
    s.reachable = reachable;
    s.step = Math.max(1, Math.min(step, reachable, NEW_VISIT_STEPS));
  }

  /** O horário livre em mãos com este início e profissional. */
  private slotOf(start: string | undefined, professionalId: number | undefined): FreeSlot | undefined {
    return this.slots.find((slot) => slot.start === start && slot.professionalId === professionalId);
  }

  private unitId(): number | undefined {
    return this.screen?.unit;
  }

  // :: Consultas

  private async findCustomers(text: string): Promise<{ id: number; label: string }[]> {
    const search = text.trim();
    const token = ++this.searches;
    let page;
    try {
      page = (
        await new CustomerQuery()
          .search(search)
          .size(25)
          .sort([{ field: 'name', desc: false }])
          .run(apiSession())
      ).page;
    } catch (caught) {
      // a busca é só uma consulta da combo: falhou, a lista fica vazia e o motivo vai ao aviso
      if (token === this.searches) this.app.unexpected(t('schedule.new.searchFailed'), caught);
      return [];
    }
    if (token !== this.searches) return [];
    return page.items.map((c) => ({ id: c.id, label: `${c.name} · ${c.phones[0] ? formatPhone(c.phones[0]) : c.cpf}` }));
  }

  // :: Carga

  /** Busca o que falta para o que está escolhido; a resposta toma a sua vez (regra 19). */
  private ensureLoaded(): void {
    const s = this.scope;
    const needCatalog = !this.catalog;
    const customer = s.customer;
    const needCustomer = customer !== undefined && customer !== this.customerFor;
    const unitId = this.unitId();
    const slotsSignature = s.reachable >= 4 && unitId ? `${unitId}|${s.date}|${s.services.join(',')}` : '';
    const needSlots = slotsSignature !== '' && slotsSignature !== this.slotsFor;
    if (!needCatalog && !needCustomer && !needSlots) return;

    const token = ++this.pending;
    s.loading = needCatalog || needCustomer;
    if (needSlots) {
      s.slotsLoading = true;
      s.slotsNote = '';
    }
    const fetched = async (): Promise<Fetched> => {
      const [catalog, info, pets, slots] = await Promise.all([
        needCatalog
          ? Promise.all([new ServiceQuery().run(apiSession()).then((o) => o.services), new ServiceCategoryQuery().run(apiSession()).then((o) => o.categories)])
          : undefined,
        needCustomer
          ? new CustomerGet()
              .id(customer)
              .run(apiSession())
              .then((o): CustomerHit => o.customer)
              .catch((caught: unknown) => (caught instanceof ApiError && caught.status === 404 ? undefined : Promise.reject(caught)))
          : undefined,
        needCustomer
          ? new CustomerPetQuery()
              .id(customer)
              .run(apiSession())
              .then((o): PetHit[] => o.pets)
              .catch(() => [] as PetHit[])
          : undefined,
        needSlots
          ? new FreeSlotQuery()
              .unit(unitId!)
              .date(s.date)
              .services(s.services)
              .run(apiSession())
              .then((o) => o.slots)
          : undefined,
      ]);
      return {
        ...(catalog && { catalog: { services: catalog[0], categories: catalog[1] } }),
        ...(needCustomer && { customer: { id: customer, info, pets: pets ?? [] } }),
        ...(slots && { slots: { signature: slotsSignature, list: slots } }),
      };
    };
    void this.deliver(
      fetched(),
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

  private receive(data: Fetched): void {
    const s = this.scope;
    const before = [s.step, s.customer, s.pet, s.services.join(), s.start].join('|');
    if (data.catalog) this.catalog = data.catalog;
    if (data.customer) {
      this.customerFor = data.customer.id;
      s.customerInfo = data.customer.info;
      // a foto vem como caminho da API; a view recebe o endereço pronto
      s.pets = data.customer.pets.map((pet) => ({
        ...pet,
        photoUrl: apiUrl(pet.photoUrl),
        title: `${pet.name} ${pet.sex === 'F' ? '♀' : '♂'}`,
        detail: [pet.speciesName, pet.breedName, pet.size].filter(Boolean).join(' · '),
      }));
      if (!data.customer.info) {
        // tutor do endereço que não existe mais: recomeça pelo tutor
        s.customer = undefined;
        s.pet = undefined;
      } else if (s.pet !== undefined && !s.pets.some((pet) => pet.id === s.pet)) {
        s.pet = undefined;
      }
    }
    this.showServices();
    if (data.slots) {
      this.slotsFor = data.slots.signature;
      this.slots = data.slots.list;
      this.showProfessionals();
      this.showSlots();
      const chosen = this.slotOf(s.start, s.professional);
      if (s.start && !chosen) this.clearSlot();
      s.professionalName = chosen?.professionalName ?? '';
    }
    this.reach(s.step);
    // o que o endereço trouxe e não vale mais sai dele
    if ([s.step, s.customer, s.pet, s.services.join(), s.start].join('|') !== before) this.updateHistory();
    // a escolha recém-validada pode pedir os horários
    this.ensureLoaded();
  }

  /** Serviços oferecidos com o preço pelo porte do pet; confere se cabem num agendamento. */
  private showServices(): void {
    const s = this.scope;
    const catalog = this.catalog;
    if (!catalog) return;
    const size = s.petInfo?.size ?? 'M';
    const categories = new Map(catalog.categories.map((c) => [c.id, c.name]));
    const choices: ServiceChoice[] = catalog.services.map((service) => ({
      id: service.id,
      name: service.name,
      categoryName: categories.get(service.category) ?? service.category,
      minutes: service.minutes,
      price: service.prices[size],
      label: `${service.name} · ${durationLabel(service.minutes)} · ${formatMoney(service.prices[size])}`,
    }));
    if (choices.map((c) => c.label).join() !== s.serviceChoices.map((c) => c.label).join()) s.serviceChoices = choices;
    const known = new Map(catalog.services.map((service) => [service.id, service]));
    const services = s.services.filter((id) => known.has(id));
    if (services.length !== s.services.length) s.services = services;
    const teams = new Set(services.map((id) => SERVICE_TEAMS[known.get(id)!.category]));
    s.servicesError =
      teams.size > 1 ? t('schedule.new.oneTeam', { teams: [...teams].map((team) => TEAM_LABELS[team ?? ''] ?? team).join(t('schedule.team.and')) }) : '';
  }

  private showProfessionals(): void {
    const s = this.scope;
    const people = new Map<number, string>();
    for (const slot of this.slots) people.set(slot.professionalId, slot.professionalName);
    const choices = [{ id: undefined as number | undefined, label: t('schedule.allProfessionals') }, ...[...people].map(([id, label]) => ({ id, label }))];
    const current = s.professionalChoices[s.professionalFilter]?.id;
    if (choices.map((c) => c.label).join() !== s.professionalChoices.map((c) => c.label).join()) s.professionalChoices = choices;
    s.professionalFilter = Math.max(
      0,
      choices.findIndex((c) => c.id === current),
    );
  }

  /** Os horários por profissional, com os filtros de profissional e de "a partir de". */
  private showSlots(): void {
    const s = this.scope;
    const who = s.professionalChoices[s.professionalFilter]?.id;
    const from = parseTime(s.fromTime);
    const groups = new Map<number, SlotGroup>();
    for (const slot of this.slots) {
      if (who !== undefined && slot.professionalId !== who) continue;
      if (from !== undefined && minutesOf(slot.start) < from) continue;
      let group = groups.get(slot.professionalId);
      if (!group)
        groups.set(slot.professionalId, (group = { professionalId: slot.professionalId, professionalName: slot.professionalName, slots: [], label: '' }));
      group.slots.push({ start: slot.start, label: slot.start.slice(11, 16) });
    }
    for (const group of groups.values()) {
      const count = group.slots.length;
      group.label = `${group.professionalName} · ${t('schedule.new.slots', { count })}`;
    }
    s.slotGroups = [...groups.values()];
    if (s.slotsNote === '' || !s.slotsLoading) {
      s.slotsNote = this.slots.length === 0 ? t('schedule.new.noSlots') : groups.size === 0 ? t('schedule.new.noSlotsFiltered') : '';
    }
  }
}
