/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O presenter da aplicação: lista os places, guarda a sessão, oferece os slots do corpo e do
 * diálogo e mostra os avisos.
 */
import {
  ApplicationPresenter,
  Logger,
  type AlertSeverity,
  type FlipIntent,
  type HistoryManager,
  type ScopeSlot,
} from 'wdc-cube';
import { RestErrors, SessionDelete, SessionGet } from 'petshop-shared-api';
import type { Session } from '../domain/index';
import { t } from '../i18n/i18n';
import { apiSession, Clock, HttpClient } from '../infra/index';
import { AccountKeys } from './concrete/account/account.key';
import { ForgotPasswordKeys } from './concrete/account/forgot-password/forgot-password.key';
import { SignInKeys } from './concrete/account/sign-in/sign-in.key';
import { BreedsKeys } from './concrete/restricted/breeds/breeds.key';
import { CampaignsKeys } from './concrete/restricted/campaigns/campaigns.key';
import { CampaignEditorKeys } from './concrete/restricted/campaigns/editor/campaign-editor.key';
import { CashKeys } from './concrete/restricted/cash/cash.key';
import { CashClosingKeys } from './concrete/restricted/cash/closing/cash-closing.key';
import { CashWithdrawalKeys } from './concrete/restricted/cash/withdrawal/cash-withdrawal.key';
import { CustomersKeys } from './concrete/restricted/customers/customers.key';
import { CustomerDetailKeys } from './concrete/restricted/customers/detail/customer-detail.key';
import { CustomerDeleteKeys } from './concrete/restricted/customers/detail/delete/customer-delete.key';
import { CustomerPetKeys } from './concrete/restricted/customers/detail/pet/customer-pet.key';
import { CustomerListKeys } from './concrete/restricted/customers/list/customer-list.key';
import { CustomerNewKeys } from './concrete/restricted/customers/list/new/customer-new.key';
import { DashboardKeys } from './concrete/restricted/dashboard/dashboard.key';
import { PetDetailKeys } from './concrete/restricted/pets/detail/pet-detail.key';
import { PetListKeys } from './concrete/restricted/pets/list/pet-list.key';
import { PetsKeys } from './concrete/restricted/pets/pets.key';
import { PosPaymentKeys } from './concrete/restricted/pos/payment/pos-payment.key';
import { PosKeys } from './concrete/restricted/pos/pos.key';
import { PosReceiptKeys } from './concrete/restricted/pos/receipt/pos-receipt.key';
import { ProductCategoriesKeys } from './concrete/restricted/products/categories/product-categories.key';
import { ProductDetailKeys } from './concrete/restricted/products/detail/product-detail.key';
import { ProductImportKeys } from './concrete/restricted/products/list/import/product-import.key';
import { ProductListKeys } from './concrete/restricted/products/list/product-list.key';
import { ProductsKeys } from './concrete/restricted/products/products.key';
import { ReportsKeys } from './concrete/restricted/reports/reports.key';
import { RestrictedKeys } from './concrete/restricted/restricted.key';
import { SaleDetailKeys } from './concrete/restricted/sales/detail/sale-detail.key';
import { SalesKeys } from './concrete/restricted/sales/sales.key';
import { ScheduleNewKeys } from './concrete/restricted/schedule/new/schedule-new.key';
import { ScheduleKeys } from './concrete/restricted/schedule/schedule.key';
import { ScheduleVisitKeys } from './concrete/restricted/schedule/visit/schedule-visit.key';
import { ServiceNewKeys } from './concrete/restricted/services/new/service-new.key';
import { ServicesKeys } from './concrete/restricted/services/services.key';
import { SettingsKeys } from './concrete/restricted/settings/settings.key';
import { SettingsUserKeys } from './concrete/restricted/settings/user/settings-user.key';
import { StockCountKeys } from './concrete/restricted/stock/count/stock-count.key';
import { StockMovementKeys } from './concrete/restricted/stock/movement/stock-movement.key';
import { StockKeys } from './concrete/restricted/stock/stock.key';
import { SupplierOrderKeys } from './concrete/restricted/suppliers/detail/order/supplier-order.key';
import { SupplierDetailKeys } from './concrete/restricted/suppliers/detail/supplier-detail.key';
import { SupplierListKeys } from './concrete/restricted/suppliers/list/supplier-list.key';
import { SuppliersKeys } from './concrete/restricted/suppliers/suppliers.key';
import { RootKeys } from './root.key';
import { AlertScope, RootScope, type IDialogScope } from './root.scope';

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
  /** O dia em que a aplicação está: o último que `checkDay` viu. */
  private day = Clock.INSTANCE.today();
  /** Quem quer saber da virada do dia (as telas que mostram "hoje"). */
  private readonly dayWatchers = new Set<(today: string) => void>();

  constructor(historyManager: HistoryManager) {
    super(historyManager, new RootScope());
    // Os places que um endereço pode nomear. Lidos aqui, no construtor: todos os módulos de keys já
    // carregaram. Um place fora da lista não abre por endereço.
    this.setPlaces([
      AccountKeys.place,
      SignInKeys.place,
      ForgotPasswordKeys.place,
      RestrictedKeys.place,
      DashboardKeys.place,
      ScheduleKeys.place,
      ScheduleNewKeys.place,
      ScheduleVisitKeys.place,
      CustomersKeys.place,
      CustomerListKeys.place,
      CustomerNewKeys.place,
      CustomerDetailKeys.place,
      CustomerPetKeys.place,
      CustomerDeleteKeys.place,
      PetsKeys.place,
      PetListKeys.place,
      PetDetailKeys.place,
      ServicesKeys.place,
      ServiceNewKeys.place,
      ProductsKeys.place,
      ProductListKeys.place,
      ProductImportKeys.place,
      ProductDetailKeys.place,
      ProductCategoriesKeys.place,
      StockKeys.place,
      StockMovementKeys.place,
      StockCountKeys.place,
      PosKeys.place,
      PosPaymentKeys.place,
      PosReceiptKeys.place,
      SalesKeys.place,
      SaleDetailKeys.place,
      CashKeys.place,
      CashClosingKeys.place,
      CashWithdrawalKeys.place,
      SuppliersKeys.place,
      SupplierListKeys.place,
      SupplierDetailKeys.place,
      SupplierOrderKeys.place,
      CampaignsKeys.place,
      CampaignEditorKeys.place,
      ReportsKeys.place,
      BreedsKeys.place,
      SettingsKeys.place,
      SettingsUserKeys.place,
    ]);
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
    const session = await this.fetchSession();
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
      const session = apiSession();
      if (session.token) await new SessionDelete().run(session);
    } catch (caught) {
      LOG.warn('Saída: o servidor não confirmou o fim da sessão', caught);
    } finally {
      HttpClient.INSTANCE.token = undefined;
      this.applySession(undefined);
    }
    await new SignInKeys(this).flip();
  }

  /** A sessão do token guardado, ou `undefined` (sem token, ou vencido: então o token é esquecido). */
  private async fetchSession(): Promise<Session | undefined> {
    const session = apiSession();
    if (!session.token) return undefined;
    try {
      return (await new SessionGet().run(session)).session;
    } catch (caught) {
      if (!RestErrors.Session.is(caught)) throw caught;
      HttpClient.INSTANCE.token = undefined;
      return undefined;
    }
  }

  private async restoreSession(): Promise<void> {
    try {
      this.applySession(await this.fetchSession());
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
    this.dayWatchers.add(listener);
    return () => this.dayWatchers.delete(listener);
  }

  /**
   * Confere se o dia virou desde a última vez e, se virou, avisa quem assinou. O relógio não se observa
   * sozinho: o renderer chama isto quando a pessoa volta (foco, visibilidade) ou age (toque, tecla), e de
   * minuto em minuto. Barato: compara duas datas.
   */
  checkDay(): void {
    const today = Clock.INSTANCE.today();
    if (today === this.day) return;
    this.day = today;
    for (const listener of [...this.dayWatchers]) listener(today);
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
