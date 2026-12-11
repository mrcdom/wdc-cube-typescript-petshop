/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * O presenter da aplicação: lista os places, guarda a sessão, oferece os slots do corpo e do
 * diálogo e mostra os avisos.
 *
 * Divisão: a lista de places é declarada em `app-places.ts`, a leitura e o fim da sessão na API em
 * `session-api.ts` e a virada do dia em `day-watch.ts`. A raiz guarda a sessão e muda o scope.
 */
import { ApplicationPresenter, Logger, type AlertSeverity, type FlipIntent, type HistoryManager, type ScopeSlot } from 'wdc-cube';
import type { Session } from '../domain/index';
import { t } from '../i18n/i18n';
import { Clock, HttpClient } from '../infra/index';
import { appPlaces } from './app-places';
import { SignInKeys } from './concrete/account/sign-in/sign-in.key';
import { RestrictedKeys } from './concrete/restricted/restricted.key';
import { DayWatch } from './day-watch';
import { RootKeys } from './root.key';
import { AlertScope, RootScope, type IDialogScope } from './root.scope';
import { closeSession, fetchSession } from './session-api';

const LOG = Logger.get('Petshop.RootPresenter');

/** O presenter da aplicação. */
export class RootPresenter extends ApplicationPresenter<RootScope> {
  private readonly bodySlot: ScopeSlot = (scope) => {
    this.scope.body = scope ?? undefined;
  };

  private readonly dialogSlot: ScopeSlot = (scope) => {
    if (this.scope.dialog === scope) return;
    this.scope.dialog = (scope ?? undefined) as IDialogScope | undefined;
    if (this.scope.dialog && typeof this.scope.dialog.onClose !== 'function') {
      LOG.error(`Diálogo sem onClose: ${this.scope.dialog.constructor.name}`);
    }
  };

  /** A sessão aberta (carregada no login e na volta ao aplicativo, regra 15). */
  private currentSession: Session | undefined;
  private expired: () => Promise<void> = async () => {};
  /** A virada do dia: o último dia que `checkDay` viu e quem assinou. */
  private readonly days = new DayWatch(Clock.INSTANCE.today());

  constructor(historyManager: HistoryManager) {
    super(historyManager, new RootScope());
    // Os places que um endereço pode nomear (lidos aqui, no construtor: ver app-places.ts).
    this.setPlaces(appPlaces());
  }

  /** Parte o aplicativo no endereço atual; devolve a limpeza (para o dono da view). */
  initialize(): () => void {
    let initialized = false;
    const bootstrap = async () => {
      try {
        await this.kickStart(RootKeys.place);
        initialized = true;
      } catch (error) {
        LOG.error('Partida', error);
        this.release();
      }
    };
    bootstrap().catch(LOG.caught);
    return () => {
      if (initialized) this.release();
    };
  }

  override async applyParameters(intent: FlipIntent, initialization: boolean, last: boolean): Promise<boolean> {
    const keys = new RootKeys(this, intent);

    if (initialization) {
      this.expired = this.action(this.onSessionExpired);
      HttpClient.INSTANCE.onUnauthorized = () => void this.expired();
      // A sessão é o dado de que a navegação precisa para decidir (a guarda): carregada na partida.
      await this.restoreSession();
      // O kickStart chama a raiz com `last` mesmo quando o endereço é fundo, e viaja depois. A raiz só
      // relê o endereço (a exceção registrada da regra 8): se o destino não é ela, deixa viajar.
      const target = this.newIntentFromString(this.historyManager.location);
      if (target.place !== this.rootPlace) return false;
    }

    if (last) {
      // A raiz sozinha não é uma tela: a loja decide (login ou a entrada do perfil).
      this.bodySlot(undefined);
      await this.flipToIntent(intent.redirect(RestrictedKeys.place));
      return false;
    }

    keys.parentSlot = this.bodySlot;
    keys.dialogSlot = this.dialogSlot;
    return true;
  }

  // :: Sessão

  /** A sessão aberta, ou `undefined`. */
  get session(): Session | undefined {
    return this.currentSession;
  }

  /**
   * Relê a sessão do servidor, depois de gravar algo que ela mostra (a unidade, o próprio usuário). Sem
   * sessão (401), devolve `undefined`: o aviso de sessão vencida já entra na sua vez (`onUnauthorized`).
   */
  async reloadSession(): Promise<Session | undefined> {
    const session = await fetchSession();
    if (session) this.applySession(session);
    return session;
  }

  /** Guarda a sessão (login) ou a esquece (saída). */
  applySession(session: Session | undefined): void {
    this.currentSession = session;
  }

  /**
   * Manda para o login levando o destino recusado. Keys do estado, mesmo no meio de um flip: o que
   * importa da intenção recusada vai explícito em `next`.
   */
  async demandSignIn(refused?: FlipIntent): Promise<void> {
    // a loja sem nada a mais é o destino padrão do login: não precisa ir em `next`
    const useful = refused && (refused.place !== RestrictedKeys.place || refused.getQueryString() !== '');
    await new SignInKeys(this).withNext(useful ? refused : undefined).flip();
  }

  /** Depois do login: o destino guardado, ou a entrada da loja. */
  async enter(next: string | undefined): Promise<void> {
    if (next) {
      try {
        await this.flipToIntentString(next);
        return;
      } catch (caught) {
        LOG.warn(`Destino guardado inválido: ${next}`, caught);
      }
    }
    await new RestrictedKeys(this).flip();
  }

  /**
   * Sai: fecha a sessão e volta ao login. O token local é descartado mesmo se o servidor falhar
   * (`SessionDelete`); por isso a ida ao login também não depende da resposta — sem ela, a pessoa
   * ficaria na casca já sem sessão, e cada tela falharia em vez de levar ao login.
   */
  async signOut(): Promise<void> {
    try {
      await closeSession();
    } catch (caught) {
      LOG.warn('Saída: o servidor não confirmou o fim da sessão', caught);
    } finally {
      HttpClient.INSTANCE.token = undefined;
      this.applySession(undefined);
    }
    await new SignInKeys(this).flip();
  }

  private async restoreSession(): Promise<void> {
    try {
      this.applySession(await fetchSession());
    } catch (caught) {
      // sem a sessão, a guarda manda ao login; a falha fica avisada
      this.unexpected(t('root.sessionLost'), caught);
    }
  }

  /** A API respondeu 401 com sessão aberta: a sessão venceu. */
  protected async onSessionExpired(): Promise<void> {
    if (!this.currentSession) return;
    this.applySession(undefined);
    this.alert('info', t('root.sessionEndedTitle'), t('root.sessionEnded'));
    await this.demandSignIn(this.newFlipIntent(this.lastPlace));
  }

  // :: Virada do dia

  /**
   * Assina a virada do dia. O presenter passa uma AÇÃO (`this.action(...)`): o aviso chega de fora e
   * toma a sua vez (regra 19); a de um presenter já solto é descartada. Devolve o cancelamento, que o
   * assinante chama no `release`.
   */
  watchDay(listener: (today: string) => void): () => void {
    return this.days.watch(listener);
  }

  /**
   * Confere se o dia virou desde a última vez e, se virou, avisa quem assinou. O relógio não se observa
   * sozinho: o renderer chama isto quando a pessoa volta (foco, visibilidade) ou age (toque, tecla), e de
   * minuto em minuto. Barato: compara duas datas.
   */
  checkDay(): void {
    this.days.check(Clock.INSTANCE.today());
  }

  // :: Avisos

  override unexpected(message: string, error: unknown): void {
    super.unexpected(message, error);
    this.alert('error', t('root.unexpectedTitle'), message);
  }

  override alert(severity: AlertSeverity, title: string, message: string, onClose?: () => Promise<void>): void {
    const alert = new AlertScope();
    alert.severity = severity;
    alert.title = title;
    alert.message = message;
    alert.onClose = this.action(async () => {
      this.scope.alert = undefined;
      if (onClose) await onClose();
    });
    alert.update = this.update;
    this.scope.alert = alert;
  }
}
