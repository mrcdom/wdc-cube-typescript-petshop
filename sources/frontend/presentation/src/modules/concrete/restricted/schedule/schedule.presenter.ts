/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Presenter de `/store/schedule` (Agenda): dia ou semana, filtros no endereço, cartões arrastáveis com
 * remarcação otimista (volta se o servidor recusar), menu de situações e lembretes. Os diálogos
 * filhos (novo agendamento, atendimento) avisam `refresh()` depois de mudar os dados.
 */
import { t } from '../../../../i18n/i18n';
import { CubePresenter, untracked, type FlipIntent } from 'wdc-cube';
import { ApiError, type VisitStatus } from '../../../../domain/index';
import { Clock } from '../../../../infra/index';
import type { RootPresenter } from '../../../root.presenter';
import type { RestrictedPresenter } from '../restricted.presenter';
import type { ScheduleQuery, VisitRow } from './schedule-query';
import { ScheduleKeys, type ScheduleViewMode } from './schedule.key';
import { ScheduleColumnScope, ScheduleScope, VisitCardScope } from './schedule.scope';
import { addDays, isMovable } from './schedule-time';
import { boardOf } from './schedule-layout';
import { BOOKERS, loadSignatureOf, movedVisitOf, scheduleQueryOf, withVisit } from './schedule-board';
import { markPending, writeBoard } from './schedule-board-writer';
import { ScheduleData, type ScheduleLoaded } from './schedule-data';
import { ScheduleNewKeys } from './new/schedule-new.key';
import { ScheduleVisitKeys } from './visit/schedule-visit.key';

/** Tela agenda. */
export class SchedulePresenter extends CubePresenter<RootPresenter, ScheduleScope> {
  private shell: RestrictedPresenter | undefined;
  /** Ficha de pedido: só conta para cima e nunca volta (regra 18). */
  private pending = 0;
  /** Assinatura da última carga pedida e da que está em mãos (regra 17: passar não é recarregar). */
  private requested = '';
  private loadedFor = '';
  /**
   * Acesso à API (cache das referências). Quem muda o scope é este presenter: os colaboradores devolvem
   * valores (`ScheduleData`, `schedule-board`, `schedule-layout`) ou recebem dele, explicitamente e na vez
   * dele, o objeto a escrever (`schedule-board-writer`, `schedule-card`).
   */
  private readonly api = new ScheduleData();
  /** Dados em mãos, mudados só por entregas e ações. */
  private data: ScheduleLoaded | undefined;
  /** Cancels the subscription to the day turnover. */
  private stopWatchingDay = () => {};

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new ScheduleScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, _last: boolean): Promise<boolean> {
    const keys = new ScheduleKeys(this.app, intent);
    // on every call: the level above decides the shell (and the slot, used straight from the keys) (rule 1)
    this.shell = keys.owner;
    if (!(await this.shell?.allowEntry('schedule', intent))) return false;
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
      // the signature does not come back on a failed flip: it waits for the commit (rule 18)
      this.afterCommit(() => (this.stopWatchingDay = this.app.watchDay(this.action(this.onNewDay))));
      this.scope.canCreate = !!profile && BOOKERS.includes(profile);
      this.scope.canFilterProfessional = profile !== 'groomer';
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

  // :: Actions

  protected async onPickDate(iso: string): Promise<void> {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    this.scope.date = iso === this.scope.today ? undefined : iso;
    this.followState();
  }

  protected async onShift(direction: number): Promise<void> {
    const step = this.scope.view === 'week' ? 7 : 1;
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

  // :: Loading

  private queryOf(): ScheduleQuery {
    const s = this.scope;
    return scheduleQueryOf(s.shownDate, s.view, this.shell?.unitId ?? 0, s.canFilterProfessional ? s.professional : undefined, s.kind);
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
      this.api.load(query, this.scope.today),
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

  private signatureOf(query: ScheduleQuery): string {
    return loadSignatureOf(query, this.scope.today);
  }

  // :: O que a tela mostra

  /** Monta a tela com os dados em mãos (depois de uma carga, de uma remarcação ou de uma mudança). */
  private show(): void {
    const loaded = this.data;
    if (!loaded) return;
    const profile = this.app.session?.user.profile;
    writeBoard(this.scope, boardOf(loaded, this.scope.view, this.scope.today, this.app.session?.user), loaded.refs, loaded.query.unitId, {
      newColumn: (identity) => this.newColumn(identity),
      newCard: (id) => this.newCard(id),
      photoUrl: (petId) => this.api.photoUrl(petId),
      canMove: !!profile && BOOKERS.includes(profile),
    });
  }

  private newColumn(identity: string): ScheduleColumnScope {
    // new object: outside the journal (NEW_SCOPE_NOTE in modules/links.ts)
    const column = untracked(() => new ScheduleColumnScope());
    column.identity = identity;
    column.onDropVisit = this.action(async (id: number, minute: number) => this.move(id, column.day, minute, column.professionalId));
    column.update = this.update;
    return column;
  }

  private newCard(id: number): VisitCardScope {
    const card = untracked(() => new VisitCardScope());
    card.onOpen = this.action(async () => this.open(id));
    card.onAdvance = this.action(async (status: VisitStatus) => this.advance(id, status));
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
    const moved = movedVisitOf(visit, day, minute, professionalId, loaded.refs.users);
    if (!moved) return;
    this.replace(moved);
    markPending(this.scope, id, true);
    try {
      this.replace(await this.api.move(id, moved.start, moved.professionalId));
    } catch (caught) {
      this.replace(visit);
      if (caught instanceof ApiError && caught.status >= 400 && caught.status < 500) {
        this.app.alert('warning', t('schedule.moveFailed'), caught.message);
      } else {
        throw caught;
      }
    } finally {
      markPending(this.scope, id, false);
    }
  }

  private async advance(id: number, status: VisitStatus): Promise<void> {
    try {
      this.replace(await this.api.advance(id, status));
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
    this.data = withVisit(loaded, visit);
    this.show();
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
