/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Guarda da área restrita e casca da loja: sem sessão, manda para o login levando o destino; com
 * sessão, desenha a casca (menu e cabeçalho) e oferece o corpo às telas. Cada tela pede entrada por
 * seção (`allowEntry`), conforme o perfil.
 */
import { CubePresenter, NOOP_VOID, Scope, untracked, type FlipIntent, type Place, type ScopeSlot } from 'wdc-cube';
import { profileLabel, type Session } from '../../../domain/index';
import { t } from '../../../i18n/i18n';
import { readStored, writeStored } from '../../../infra/index';
import type { RootPresenter } from '../../root.presenter';
import { RestrictedKeys } from './restricted.key';
import { NavItemScope, RestrictedScope } from './restricted.scope';
import { SECTIONS, sectionsFor, type Section, type SectionId } from './sections';
import { TourPresenter } from './tour/tour.presenter';

/**
 * Chave no `localStorage` do menu recolhido. É preferência de quem usa, não identidade da tela: fica
 * fora do endereço (um link mandado a um colega abre com o menu dele).
 */
const MENU_KEY = 'petshop:menu';

/** Guarda de sessão e casca da loja. */
export class RestrictedPresenter extends CubePresenter<RootPresenter, RestrictedScope> {
  private dialogSlot: ScopeSlot = NOOP_VOID;
  /** O tour aberto (filho dedicado, liberado com a casca); no diário, para um flip que falhe o devolver (regra 18). */
  private readonly tour = Scope.property(this.scope, undefined as TourPresenter | undefined);
  private readonly bodySlot: ScopeSlot = (scope) => {
    this.scope.body = scope ?? undefined;
  };

  constructor(app: RootPresenter) {
    // outside the journal: see NEW_SCOPE_NOTE in modules/links.ts
    super(
      app,
      untracked(() => new RestrictedScope()),
    );
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new RestrictedKeys(this.app, intent);
    // o slot do nível de cima numa local: o mesmo nome passa adiante, ao corpo (keys.parentSlot = this.bodySlot)
    const parentSlot = keys.parentSlot;
    // campo, e não local: o tour, aberto fora do flip, também o usa
    this.dialogSlot = keys.dialogSlot;

    const session = this.app.session;
    if (!session) {
      // Keys do estado no meio do flip, e está certo: o que importa da intenção em trânsito vai
      // explícito em `next`, e o login devolve a pessoa a ela depois (regra 11).
      await this.app.demandSignIn(intent);
      return false;
    }

    keys.owner = this;
    if (initialization) {
      this.scope.onSelectUnit = this.action(this.onSelectUnit);
      this.scope.onSignOut = this.action(this.onSignOut);
      this.scope.onOpenTour = this.action(this.onOpenTour);
      this.scope.onToggleMenu = this.action(this.onToggleMenu);
      this.scope.menuExpanded = readStored('local', MENU_KEY) !== 'collapsed';
      this.showSession(session);
    }

    this.scope.unitId = this.unitOf(keys.unit, session);
    this.markCurrent(intent.place);
    parentSlot(this.scope);

    if (last) {
      // A área sozinha não é uma tela: vai à de entrada do perfil, com a intenção em trânsito.
      await this.app.flipToIntent(intent.redirect(this.landingPlace(session)));
      return false;
    }
    // O tour é um diálogo da casca SOBRE a tela atual, que fica no caminho (e viva) atrás dele.
    this.arrangeTour(keys.tour);
    keys.parentSlot = this.bodySlot;
    return true;
  }

  override publishParameters(intent: FlipIntent): void {
    const keys = new RestrictedKeys(this.app, intent);
    const session = this.app.session;
    // a unidade padrão do usuário fica fora do endereço
    keys.unit = session && this.scope.unitId !== this.defaultUnit(session) ? this.scope.unitId : undefined;
    keys.tour = this.tour()?.scope.page;
  }

  /** Fecha o tour: mesma face, sem flip (regra 7). Chamado pela ação de fechar do próprio tour. */
  closeTour(): void {
    this.arrangeTour(undefined);
    this.updateHistory();
  }

  /**
   * Chamado no começo do `applyParameters` de cada tela de seção, ANTES de qualquer pedido à rede.
   * Recusa em nome da tela, no meio do flip: redireciona com a intenção que a tela passou.
   */
  async allowEntry(section: SectionId, intent: FlipIntent): Promise<boolean> {
    const session = this.app.session;
    if (session && this.allows(section, session)) return true;
    await this.app.flipToIntent(intent.redirect(session ? this.landingPlace(session) : RestrictedKeys.place));
    return false;
  }

  /**
   * Quem grava algo que a sessão mostra (os dados da unidade, o próprio usuário) avisa a casca, de dentro
   * da ação de gravar (que já tem a vez): ela relê a sessão do servidor e redesenha o cabeçalho, o
   * seletor de unidade e o menu. Se o perfil mudou ou a unidade em que se trabalha saiu da lista, viaja ao
   * mesmo endereço, como na troca de unidade (`onSelectUnit`): a guarda de cada tela decide de novo
   * (`allowEntry` manda à entrada do perfil o que ele não vê mais) e as telas recarregam pela unidade, que
   * volta à padrão. Senão só o endereço acompanha (a unidade padrão pode ter mudado).
   */
  async refreshSession(): Promise<void> {
    const before = this.app.session;
    const session = await this.app.reloadSession();
    if (!session) return;
    this.showSession(session);
    const lostUnit = !session.units.some((unit) => unit.id === this.scope.unitId);
    if (lostUnit || before?.user.profile !== session.user.profile) {
      const left = before?.units.find((unit) => unit.id === this.scope.unitId)?.name ?? t('shell.previousUnit');
      // a viagem nasce do estado (regra 8); a unidade perdida sai, e a casca escolhe a padrão
      const intent = this.app.newFlipIntent(this.app.lastPlace);
      if (lostUnit) new RestrictedKeys(this.app, intent).unit = undefined;
      await this.app.flipToIntent(intent);
      // o aviso vem depois da viagem: um scope novo criado antes seria ligado pela view no meio dela
      if (lostUnit) this.app.alert('info', t('shell.unitChangedTitle'), t('shell.unitChanged', { unit: left }));
    } else {
      this.updateHistory();
    }
  }

  /** A unidade em que se trabalha. */
  get unitId(): number {
    return this.scope.unitId;
  }

  /**
   * A unidade é o contexto de tudo o que está aberto (a tela e os diálogos sobre ela), e só a casca
   * sabe que ele mudou. Por isso, e não por descuido da regra 7, troca por uma viagem ao próprio
   * endereço com a unidade nova: cada presenter do caminho recebe `applyParameters`, compara a unidade
   * com a da carga em mãos (regra 17) e recarrega o que dependia dela. Nenhuma tela precisa de aviso
   * à parte, e um flip que falhe devolve a unidade anterior.
   */
  protected async onSelectUnit(unitId: number): Promise<void> {
    const session = this.app.session;
    if (!session?.units.some((unit) => unit.id === unitId) || unitId === this.scope.unitId) return;
    // a viagem nasce do estado (regra 8); só a unidade muda
    const intent = this.app.newFlipIntent(this.app.lastPlace);
    new RestrictedKeys(this.app, intent).unit = unitId === this.defaultUnit(session) ? undefined : unitId;
    await this.app.flipToIntent(intent);
  }

  protected async onSignOut(): Promise<void> {
    await this.app.signOut();
  }

  /** Abre ou recolhe o menu de seções e lembra a escolha no navegador. */
  protected async onToggleMenu(): Promise<void> {
    this.scope.menuExpanded = !this.scope.menuExpanded;
    writeStored('local', MENU_KEY, this.scope.menuExpanded ? undefined : 'collapsed');
  }

  /** Abre o tour sobre a tela atual: mesma face, sem flip (regra 7). */
  protected async onOpenTour(): Promise<void> {
    this.arrangeTour(1);
    this.updateHistory();
  }

  /**
   * Abre o tour na página, ou o fecha (`undefined`). O que sai é liberado depois do commit: um flip que
   * falhe ainda o acha vivo (padrão 9.1); fora de um flip, na hora.
   */
  private arrangeTour(page: number | undefined): void {
    const current = this.tour();
    if (page === undefined) {
      if (current) {
        this.tour(undefined);
        this.afterCommit(() => current.release());
      }
      return;
    }
    const tour = current ?? new TourPresenter(this);
    if (!current) this.tour(tour);
    tour.show(page, this.dialogSlot);
  }

  private allows(section: SectionId, session: Session): boolean {
    return SECTIONS.some((item) => item.id === section && item.profiles.includes(session.user.profile));
  }

  private landingPlace(session: Session): Place {
    return (sectionsFor(session.user.profile)[0] ?? SECTIONS[0]!).place;
  }

  /** A unidade pedida, se é do usuário (regra 10: a lista permitida vem da sessão); senão a padrão. */
  private unitOf(requested: number | undefined, session: Session): number {
    return requested !== undefined && session.units.some((unit) => unit.id === requested) ? requested : this.defaultUnit(session);
  }

  /** A unidade padrão do usuário (a primeira): fica fora do endereço. */
  private defaultUnit(session: Session): number {
    return session.units[0]?.id ?? 0;
  }

  /**
   * Cabeçalho e menu da sessão: montados ao criar a casca (refeita a cada login) e de novo quando a sessão
   * muda (`refreshSession`). Os itens do menu que ficam são os mesmos objetos (regra 16).
   */
  private showSession(session: Session): void {
    const { user } = session;
    this.scope.userName = user.name;
    this.scope.userInitials = user.initials;
    this.scope.userHue = user.hue;
    this.scope.profileLabel = profileLabel(user.profile);
    const units = session.units.map((unit) => ({ id: unit.id, label: `${unit.name} (${unit.state})` }));
    if (JSON.stringify(units) !== JSON.stringify(this.scope.units)) this.scope.units = units;
    const current = this.scope.menu;
    const menu = sectionsFor(user.profile).map((section) => current.find((item) => item.identity === section.id) ?? this.navItem(section));
    if (menu.length !== current.length || menu.some((item, index) => item !== current[index])) this.scope.menu = menu;
  }

  private navItem(section: Section): NavItemScope {
    // new object: outside the journal (NEW_SCOPE_NOTE in modules/links.ts)
    const item = untracked(() => new NavItemScope());
    item.identity = section.id;
    item.label = section.label;
    item.icon = section.icon;
    item.onSelect = this.action(async () => {
      await this.app.flip(section.place);
    });
    item.update = this.update;
    return item;
  }

  private markCurrent(place: Place): void {
    for (const item of this.scope.menu) {
      const section = SECTIONS.find((candidate) => candidate.id === item.identity);
      item.current = !!section && place.contains(section.place);
    }
  }
}
