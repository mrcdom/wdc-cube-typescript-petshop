/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Presenter de `/loja/agenda` (Agenda): dia ou semana, filtros no endereço, cartões arrastáveis com
 * remarcação otimista (volta se o servidor recusar), menu de situações e lembretes. Os diálogos
 * filhos (novo agendamento, atendimento) avisam `refresh()` depois de mudar os dados.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, profileLabel, type Profile, type Unit, type User, type VisitStatus } from '../../../../domain/index';
import { apiSession, Clock } from '../../../../infra/index';
import { PetImageGet, ServiceCategoryQuery, UnitQuery, UserQuery, VisitEventCreate, VisitUpdate } from 'petshop-shared-api';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import { queryVisits, type ScheduleQuery, type ServiceCategory, type VisitRow } from './schedule-query';
import { SCHEDULE_KINDS, ScheduleKeys, type ScheduleKind, type ScheduleViewMode } from './schedule.key';
import { ScheduleColumnScope, ScheduleScope, VisitCardScope, type ScheduleOption } from './schedule.scope';
import {
  addDays,
  assignLanes,
  dateTimeAt,
  isMovable,
  minutesOf,
  NEXT_STATUS,
  shortDayLabel,
  snapMinutes,
  STATUS_ACTION_LABELS,
  weekday,
  weekDays,
} from './schedule-time';
import { ScheduleNewKeys } from './new/schedule-new.key';
import { ScheduleVisitKeys } from './visit/schedule-visit.key';

/** Dados de referência: mudam pouco, carregados uma vez por tela. */
interface References {
  units: Unit[];
  users: User[];
  categories: ServiceCategory[];
}

/** O que uma carga traz. */
interface Loaded {
  query: ScheduleQuery;
  refs: References;
  visits: VisitRow[];
  reminders: VisitRow[];
}

/** Perfis que agendam e remarcam (a API recusa os demais). */
const BOOKERS: readonly Profile[] = ['gerente', 'recepcao', 'veterinario'];
/** Perfis que aparecem como colunas da agenda. */
const STAFF: readonly Profile[] = ['veterinario', 'banho_tosa'];

/** Tela agenda. */
export class SchedulePresenter extends CubePresenter<RootPresenter, ScheduleScope> {
  private shell: RestrictedPresenter | undefined;
  /** Ficha de pedido: só conta para cima e nunca volta (regra 18). */
  private pending = 0;
  /** Assinatura da última carga pedida e da que está em mãos (regra 17: passar não é recarregar). */
  private requested = '';
  private loadedFor = '';
  private refs: Promise<References> | undefined;
  /** Dados em mãos, mudados só por entregas e ações. */
  private data: Loaded | undefined;
  /** Cancela a assinatura da virada do dia. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // fora do diário: ver NEW_SCOPE_NOTE em modules/links.ts
    super(
      app,
      untracked(() => new ScheduleScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ScheduleKeys(this.app, intent);
    // em toda chamada: quem decide a casca (e o slot, usado direto das keys) é o nível de cima (regra 1)
    this.shell = keys.owner;
    if (!(await this.shell?.allowEntry('agenda', intent))) return false;
    keys.screen = this;
    if (initialization) {
      this.scope.onPickDate = this.action(this.onPickDate);
      this.scope.onShift = this.action(this.onShift);
      this.scope.onToday = this.action(this.onToday);
      this.scope.onPickView = this.action(this.onPickView);
      this.scope.onPickProfessional = this.action(this.onPickProfessional);
      this.scope.onPickKind = this.action(this.onPickKind);
      this.scope.onNew = this.action(this.onNew);
      this.scope.onRefresh = this.action(this.onRefresh);
      this.scope.onToggleReminders = this.action(this.onToggleReminders);
      const profile = this.app.session?.user.profile;
      // a assinatura não volta num flip que falha: espera o commit (regra 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
      this.scope.canCreate = !!profile && BOOKERS.includes(profile);
      this.scope.canFilterProfessional = profile !== 'banho_tosa';
    }
    // "hoje" é relido a cada passada: depois da meia-noite, a tela segue o dia novo na próxima viagem
    this.scope.today = Clock.INSTANCE.today();
    this.scope.date = keys.date;
    this.scope.view = keys.view;
    this.scope.professional = keys.professional;
    this.scope.kind = keys.kind;
    keys.parentSlot(this.scope);
    // a carga espera o commit e corre em paralelo; voltar de um diálogo não recarrega (regra 17), mas a
    // unidade trocada pela casca (viagem ao próprio endereço) muda a assinatura e recarrega
    this.afterCommit(() => this.ensureLoaded());
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new ScheduleKeys(this.app, intent);
    keys.date = this.scope.date;
    keys.view = this.scope.view;
    keys.professional = this.scope.professional;
    keys.kind = this.scope.kind;
  }

  override release(): void {
    this.stopWatchingDay();
    super.release();
  }

  /** Um diálogo filho mudou os dados: recarrega o que está na tela (sem esperar). */
  refresh(): void {
    this.startLoad(this.queryOf());
  }

  // :: Ações

  protected async onPickDate(iso: string): Promise<void> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    this.scope.date = iso === this.scope.today ? undefined : iso;
    this.followState();
  }

  protected async onShift(direction: number): Promise<void> {
    const step = this.scope.view === 'semana' ? 7 : 1;
    const next = addDays(this.scope.shownDate, Math.sign(direction) * step);
    this.scope.date = next === this.scope.today ? undefined : next;
    this.followState();
  }

  protected async onToday(): Promise<void> {
    this.scope.date = undefined;
    this.followState();
  }

  protected async onPickView(view: ScheduleViewMode): Promise<void> {
    if (view === this.scope.view) return;
    this.scope.view = view;
    this.followState();
  }

  protected async onPickProfessional(index: number): Promise<void> {
    this.scope.professional = this.scope.professionals[index]?.value;
    this.followState();
  }

  protected async onPickKind(index: number): Promise<void> {
    this.scope.kind = this.scope.kinds[index]?.value;
    this.followState();
  }

  protected async onNew(): Promise<void> {
    await new ScheduleNewKeys(this.app).flip();
  }

  protected async onRefresh(): Promise<void> {
    this.refresh();
  }

  protected async onToggleReminders(): Promise<void> {
    this.scope.remindersOpen = !this.scope.remindersOpen;
  }

  /**
   * O dia virou com a agenda aberta: "hoje" passa a ser o dia novo (a tela sem data no endereço o segue,
   * e os lembretes também). Com um diálogo por cima, nada muda agora: a volta a esta tela relê o relógio.
   */
  protected async onNewDay(today: string): Promise<void> {
    if (this.app.lastPlace !== ScheduleKeys.place || today === this.scope.today) return;
    this.scope.today = today;
    if (this.scope.date === today) {
      // a data escolhida virou hoje: sai do endereço, como quando se escolhe hoje
      this.scope.date = undefined;
      this.updateHistory();
    }
    this.ensureLoaded();
  }

  /** Mesmo place: estado + endereço, sem flip (regra 7); a carga vem em paralelo. */
  private followState(): void {
    this.updateHistory();
    this.ensureLoaded();
  }

  // :: Carga

  private queryOf(): ScheduleQuery {
    const date = this.scope.shownDate;
    const week = this.scope.view === 'semana';
    const days = week ? weekDays(date) : [date];
    return {
      unitId: this.shell?.unitId ?? 0,
      from: days[0]!,
      to: days[days.length - 1]!,
      professionalId: this.scope.canFilterProfessional ? this.scope.professional : undefined,
      kind: this.scope.kind,
    };
  }

  private ensureLoaded(): void {
    const query = this.queryOf();
    if (this.signatureOf(query) === this.requested) return;
    this.startLoad(query);
  }

  /** Começa uma carga; a resposta toma a sua vez pelo `deliver` (regra 19). Nunca esperada. */
  private startLoad(query: ScheduleQuery): void {
    if (!query.unitId) return;
    const token = ++this.pending;
    this.requested = this.signatureOf(query);
    this.scope.loading = true;
    void this.deliver(
      this.fetch(query),
      (loaded) => {
        if (token !== this.pending) return; // perdeu a corrida: fica quieta (regra 6)
        this.data = loaded;
        this.loadedFor = this.signatureOf(query);
        this.scope.loading = false;
        this.scope.failure = '';
        this.show();
      },
      (caught) => {
        if (token !== this.pending) return;
        this.requested = this.loadedFor;
        this.scope.loading = false;
        this.scope.failure = caught instanceof ApiError ? caught.message : t('schedule.loadFailed');
      },
    );
  }

  /** O que identifica a carga: a consulta e o dia de hoje (os lembretes são de hoje e amanhã). */
  private signatureOf(query: ScheduleQuery): string {
    return `${signatureOf(query)}|${this.scope.today}`;
  }

  private async fetch(query: ScheduleQuery): Promise<Loaded> {
    const today = this.scope.today;
    const [refs, visits, reminders] = await Promise.all([
      this.references(),
      queryVisits(query),
      queryVisits({ unitId: query.unitId, from: today, to: addDays(today, 1), statuses: 'agendado' }),
    ]);
    return { query, refs, visits, reminders };
  }

  private references(): Promise<References> {
    if (!this.refs) {
      const session = apiSession();
      this.refs = Promise.all([new UnitQuery().run(session), new UserQuery().run(session), new ServiceCategoryQuery().run(session)]).then(
        ([{ units }, { users }, { categories }]) => ({
          units,
          users,
          categories,
        }),
      );
      this.refs.catch(() => (this.refs = undefined));
    }
    return this.refs;
  }

  // :: O que a tela mostra

  /** Monta a tela com os dados em mãos (depois de uma carga, de uma remarcação ou de uma mudança). */
  private show(): void {
    const loaded = this.data;
    if (!loaded) return;
    const { query, refs, visits } = loaded;
    const unit = refs.units.find((u) => u.id === query.unitId);
    const week = this.scope.view === 'semana';
    const days = week ? weekDays(query.from) : [query.from];

    // a grade vai do menor início ao maior fim de funcionamento dos dias mostrados
    const open = days.map((day) => hoursOf(unit, day)).filter((h): h is [number, number] => !!h);
    this.scope.dayStart = open.length ? Math.min(...open.map((h) => h[0])) : 8 * 60;
    this.scope.dayEnd = open.length ? Math.max(...open.map((h) => h[1])) : 18 * 60;

    this.setOptions(refs, query.unitId);
    const shown = visits.filter((v) => v.status !== 'cancelado');
    this.scope.total = shown.length;
    this.scope.cancelled = visits.length - shown.length;

    const cards = new Map<number, VisitCardScope>();
    for (const column of this.scope.columns) for (const card of column.cards) cards.set(card.id, card);
    for (const card of this.scope.lodging) cards.set(card.id, card);
    // a hospedagem ocupa o dia todo: vai numa faixa própria, fora da grade de horários
    const timed = shown.filter((v) => v.category !== 'hospedagem');
    const lodging = shown.filter((v) => v.category === 'hospedagem');

    const before = new Map(this.scope.columns.map((column) => [String(column.identity), column]));
    const columns: ScheduleColumnScope[] = [];
    if (week) {
      for (const day of days) {
        const column = this.columnOf(before.get(`d${day}`), `d${day}`);
        column.title = shortDayLabel(day);
        const guests = lodging.filter((v) => v.start.startsWith(day)).length;
        column.subtitle = !hoursOf(unit, day) ? t('schedule.closed') : guests ? t('schedule.guests', { count: guests }) : '';
        column.today = day === this.scope.today;
        column.closed = !hoursOf(unit, day);
        column.droppable = !column.closed;
        column.day = day;
        column.professionalId = undefined;
        column.cards = this.cardsOf(
          timed.filter((v) => v.start.startsWith(day)),
          cards,
        );
        columns.push(column);
      }
    } else {
      const day = days[0]!;
      const closed = !hoursOf(unit, day);
      for (const person of this.staffOf(refs.users, query, timed)) {
        const column = this.columnOf(before.get(`p${person.id}`), `p${person.id}`);
        column.title = person.name;
        column.subtitle = profileLabel(person.profile);
        column.today = false;
        column.closed = closed;
        column.droppable = !closed;
        column.day = day;
        column.professionalId = person.id;
        column.cards = this.cardsOf(
          timed.filter((v) => v.professionalId === person.id),
          cards,
        );
        columns.push(column);
      }
    }
    this.scope.columns = columns;
    this.scope.lodging = week ? [] : lodging.sort((a, b) => a.start.localeCompare(b.start)).map((v) => this.cardOf(v, cards.get(v.id), 0, 1));
    // os lembretes são outra lista (outros cartões), reconciliada pelo id como a grade
    const reminders = new Map(this.scope.reminders.map((card) => [card.id, card]));
    this.scope.reminders = loaded.reminders
      .filter((v) => v.status === 'agendado')
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((v) => this.cardOf(v, reminders.get(v.id), 0, 1));
  }

  /** Opções dos filtros: refeitas só quando mudam (a combo não perde a escolha à toa). */
  private setOptions(refs: References, unitId: number): void {
    const professionals: ScheduleOption<number>[] = [
      { value: undefined, label: t('schedule.allProfessionals') },
      ...refs.users
        .filter((u) => STAFF.includes(u.profile) && u.unitIds.includes(unitId))
        .sort(byProfileAndName)
        .map((u) => ({ value: u.id, label: `${u.name} · ${profileLabel(u.profile)}` })),
    ];
    if (signatureOfOptions(professionals) !== signatureOfOptions(this.scope.professionals)) this.scope.professionals = professionals;
    const kinds: ScheduleOption<ScheduleKind>[] = [
      { value: undefined, label: t('schedule.allKinds') },
      ...refs.categories
        .filter((c): c is ServiceCategory & { id: ScheduleKind } => (SCHEDULE_KINDS as readonly string[]).includes(c.id))
        .map((c) => ({ value: c.id, label: c.name, color: c.color })),
    ];
    if (signatureOfOptions(kinds) !== signatureOfOptions(this.scope.kinds)) this.scope.kinds = kinds;
  }

  /** As colunas do dia: quem atende na unidade (e quem tem atendimento nela), ou o filtrado. */
  private staffOf(users: readonly User[], query: ScheduleQuery, visits: readonly VisitRow[]): User[] {
    const me = this.app.session?.user;
    if (me?.profile === 'banho_tosa') return users.filter((u) => u.id === me.id);
    const busy = new Set(visits.map((v) => v.professionalId));
    return users
      .filter((u) =>
        query.professionalId !== undefined
          ? u.id === query.professionalId
          : busy.has(u.id) || (STAFF.includes(u.profile) && u.unitIds.length === 1 && u.unitIds[0] === query.unitId),
      )
      .sort(byProfileAndName);
  }

  private columnOf(reuse: ScheduleColumnScope | undefined, identity: string): ScheduleColumnScope {
    // objeto novo: fora do diário (NEW_SCOPE_NOTE em modules/links.ts)
    if (reuse) return reuse;
    const column = untracked(() => new ScheduleColumnScope());
    column.identity = identity;
    column.onDropVisit = this.action(async (id: number, minute: number) => this.move(id, column.day, minute, column.professionalId));
    column.update = this.update;
    return column;
  }

  /** Os cartões da coluna, em faixas, reaproveitando o cartão de cada atendimento (regra 16). */
  private cardsOf(visits: readonly VisitRow[], cards: Map<number, VisitCardScope>): VisitCardScope[] {
    const sorted = [...visits].sort((a, b) => a.start.localeCompare(b.start));
    const lanes = assignLanes(sorted.map((v) => ({ start: minutesOf(v.start), end: endMinuteOf(v) })));
    return sorted.map((visit, i) => this.cardOf(visit, cards.get(visit.id), lanes[i]!.lane, lanes[i]!.lanes));
  }

  private cardOf(visit: VisitRow, reuse: VisitCardScope | undefined, lane: number, lanes: number): VisitCardScope {
    const card = reuse ?? untracked(() => new VisitCardScope());
    const profile = this.app.session?.user.profile;
    card.identity = visit.id;
    card.id = visit.id;
    card.petName = visit.petName;
    card.customerName = visit.customerName;
    card.professionalName = visit.professionalName;
    card.serviceNames = visit.serviceNames;
    card.start = visit.start;
    card.end = visit.end;
    card.startMinute = minutesOf(visit.start);
    card.endMinute = endMinuteOf(visit);
    card.lane = lane;
    card.lanes = lanes;
    card.status = visit.status;
    card.color = visit.color;
    card.price = visit.price;
    card.notes = visit.notes;
    card.photoUrl = new PetImageGet().id(visit.petId).url(apiSession());
    card.movable = isMovable(visit.status) && !!profile && BOOKERS.includes(profile);
    card.steps = NEXT_STATUS[visit.status].map((status) => ({ status, label: STATUS_ACTION_LABELS[status] }));
    if (!reuse) {
      const id = visit.id;
      card.onOpen = this.action(async () => this.open(id));
      card.onAdvance = this.action(async (status: VisitStatus) => this.advance(id, status));
    }
    card.update = this.update;
    return card;
  }

  // :: Mudanças

  /**
   * Remarca: o cartão vai na hora para o lugar novo (otimista) e volta se o servidor recusar
   * (409, horário ocupado; 422, fora do horário da unidade).
   */
  private async move(id: number, day: string, minute: number, professionalId: number | undefined): Promise<void> {
    const loaded = this.data;
    const visit = loaded?.visits.find((v) => v.id === id);
    if (!loaded || !visit || !isMovable(visit.status)) return;
    const duration = endMinuteOf(visit) - minutesOf(visit.start);
    const startMinute = Math.max(0, Math.min(snapMinutes(minute), 24 * 60 - duration));
    const start = dateTimeAt(day, startMinute);
    const target = professionalId ?? visit.professionalId;
    if (start === visit.start && target === visit.professionalId) return;
    const person = loaded.refs.users.find((u) => u.id === target);
    const moved: VisitRow = {
      ...visit,
      start,
      end: dateTimeAt(day, startMinute + duration),
      professionalId: target,
      professionalName: person?.name ?? visit.professionalName,
    };
    this.replace(moved);
    this.markPending(id, true);
    try {
      this.replace((await new VisitUpdate().id(id).start(start).professional(target).run(apiSession())).visit);
    } catch (caught) {
      this.replace(visit);
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) {
        this.app.alert('warning', t('schedule.moveFailed'), caught.message);
      } else {
        throw caught;
      }
    } finally {
      this.markPending(id, false);
    }
  }

  private async advance(id: number, status: VisitStatus): Promise<void> {
    try {
      this.replace((await new VisitEventCreate().id(id).status(status).note('').run(apiSession())).visit);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        this.app.alert('warning', t('schedule.statusFailed'), caught.message);
        this.refresh();
        return;
      }
      throw caught;
    }
  }

  private async open(id: number): Promise<void> {
    const keys = new ScheduleVisitKeys(this.app);
    keys.visit = id;
    // a linha em mãos viaja como atributo (não vai ao endereço); o diálogo a mostra sem esperar
    keys.row = this.data?.visits.find((v) => v.id === id) ?? this.data?.reminders.find((v) => v.id === id);
    await keys.flip();
  }

  /** Troca um atendimento nos dados em mãos e redesenha. */
  private replace(visit: VisitRow): void {
    const loaded = this.data;
    if (!loaded) return;
    const swap = (list: VisitRow[]) => list.map((v) => (v.id === visit.id ? visit : v));
    const inRange = visit.start.slice(0, 10) >= loaded.query.from && visit.start.slice(0, 10) <= loaded.query.to;
    const visits = loaded.visits.some((v) => v.id === visit.id) ? swap(loaded.visits) : inRange ? [...loaded.visits, visit] : loaded.visits;
    const reminders = swap(loaded.reminders);
    this.data = { ...loaded, visits, reminders };
    this.show();
  }

  private markPending(id: number, pending: boolean): void {
    for (const column of this.scope.columns) for (const card of column.cards) if (card.id === id) card.pending = pending;
  }

  /** O atendimento em mãos, se estiver na tela (o diálogo usa sem ir ao servidor). */
  visitInHand(id: number): VisitRow | undefined {
    return this.data?.visits.find((v) => v.id === id);
  }

  /** A unidade em que se trabalha (da casca). */
  get unit(): number | undefined {
    return this.shell?.unitId;
  }

  /** Data e profissional sugeridos para um agendamento novo (o que a tela mostra). */
  get suggestion(): { date: string; professionalId: number | undefined } {
    return { date: this.scope.shownDate, professionalId: this.scope.professional };
  }
}

function signatureOf(query: ScheduleQuery): string {
  return [query.unitId, query.from, query.to, query.professionalId ?? '', query.kind ?? ''].join('|');
}

function signatureOfOptions(options: readonly ScheduleOption<unknown>[]): string {
  return options.map((o) => `${String(o.value)}=${o.label}`).join('|');
}

/** Fim em minutos desde a meia-noite do dia do início (hospedagem que vira o dia fica no dia). */
function endMinuteOf(visit: Pick<VisitRow, 'start' | 'end'>): number {
  const end = minutesOf(visit.end);
  return visit.end.slice(0, 10) === visit.start.slice(0, 10) ? end : 24 * 60;
}

/** Horário de funcionamento do dia, em minutos, ou `undefined` (fechado). */
function hoursOf(unit: Unit | undefined, day: string): [number, number] | undefined {
  if (!unit || unit.holidays.includes(day)) return undefined;
  const hours = unit.hours[weekday(day)];
  return hours ? [minutesOf(hours[0]), minutesOf(hours[1])] : undefined;
}

const PROFILE_ORDER: Record<Profile, number> = { veterinario: 0, banho_tosa: 1, recepcao: 2, gerente: 3, caixa: 4 };

function byProfileAndName(a: User, b: User): number {
  return PROFILE_ORDER[a.profile] - PROFILE_ORDER[b.profile] || I18n.INSTANCE.compare(a.name, b.name);
}
