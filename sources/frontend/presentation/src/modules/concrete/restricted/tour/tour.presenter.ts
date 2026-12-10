/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Tour (Boas-vindas): diálogo da casca sobre a tela atual. É filho dedicado da casca (padrão 9.1), sem
 * place: abrir ou fechar não troca de face, e a tela de trás continua viva e desenhada. A página aberta é
 * parâmetro da casca (`RestrictedKeys.tour`).
 */
import { ChildPresenter, NOOP_VOID, untracked, type ScopeSlot } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import type { RestrictedPresenter } from '../restricted.presenter';
import { TOUR_PAGE_COUNT, TourScope, type TourPage } from './tour.scope';

/** As páginas do tour (no idioma atual). */
const pages = (): readonly TourPage[] => [
  {
    icon: '🐾',
    title: t('tour.p1.title'),
    color: '#0f766e',
    paragraphs: [
      t('tour.p1.a'),
      t('tour.p1.b'),
    ],
  },
  {
    icon: '📅',
    title: t('tour.p2.title'),
    color: '#3b6ea8',
    paragraphs: [t('tour.p2.a')],
  },
  {
    icon: '🐶',
    title: t('tour.p3.title'),
    color: '#e0a43a',
    paragraphs: [t('tour.p3.a')],
  },
  {
    icon: '🛒',
    title: t('tour.p4.title'),
    color: '#b8494a',
    paragraphs: [t('tour.p4.a')],
  },
  {
    icon: '📊',
    title: t('tour.p5.title'),
    color: '#7a5cb0',
    paragraphs: [
      t('tour.p5.a'),
      t('tour.p5.b'),
    ],
  },
  {
    icon: '⚙️',
    title: t('tour.p6.title'),
    color: '#5f9e57',
    paragraphs: [
      t('tour.p6.a'),
      t('tour.p6.b'),
    ],
  },
];

/** Diálogo boas-vindas. */
export class TourPresenter extends ChildPresenter<RestrictedPresenter, TourScope> {
  /** Campo: o dono o entrega em show() (o tour não tem keys próprias) e o release() o usa para tirar o diálogo. */
  private dialogSlot: ScopeSlot = NOOP_VOID;

  /** @param owner - A casca: fecha o tour (`closeTour`), o libera e atualiza o endereço. */
  constructor(owner: RestrictedPresenter) {
    // objeto novo: fora do diário (NEW_SCOPE_NOTE em modules/links.ts)
    super(
      owner,
      untracked(() => {
        const scope = new TourScope();
        scope.pages = pages();
        return scope;
      }),
    );
    untracked(() => {
      this.scope.onPage = this.action(this.onPage);
      this.scope.onClose = this.action(async () => this.owner.closeTour());
    });
  }

  /** Mostra a página no diálogo; o slot vem da casca a cada viagem (regra 1). */
  show(page: number, dialogSlot: ScopeSlot): void {
    this.dialogSlot = dialogSlot;
    this.scope.page = Math.min(Math.max(page, 1), TOUR_PAGE_COUNT);
    this.dialogSlot(this.scope);
  }

  override release(): void {
    // regra 12, mas só se o slot ainda é dele: um diálogo de tela pode tê-lo ocupado depois
    if (this.owner.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  protected async onPage(page: number): Promise<void> {
    if (!Number.isInteger(page) || page < 1 || page > TOUR_PAGE_COUNT || page === this.scope.page) return;
    this.scope.page = page;
    this.updateHistory(); // mesma face: sem flip (regra 7)
  }
}
