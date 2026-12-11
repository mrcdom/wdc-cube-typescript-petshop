/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Tour (Welcome): a shell dialog over the current screen. It is a dedicated child of the shell (pattern 9.1), without a
 * place: opening or closing does not change the face, and the screen behind stays alive and drawn. The open page is a
 * parameter of the shell (`RestrictedKeys.tour`).
 */
import { ChildPresenter, NOOP_VOID, untracked, type ScopeSlot } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import type { RestrictedPresenter } from '../restricted.presenter';
import { TOUR_PAGE_COUNT, TourScope, type TourPage } from './tour.scope';

/** The tour pages (in the current language). */
const pages = (): readonly TourPage[] => [
  {
    icon: '🐾',
    title: t('tour.p1.title'),
    color: '#0f766e',
    paragraphs: [t('tour.p1.a'), t('tour.p1.b')],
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
    paragraphs: [t('tour.p5.a'), t('tour.p5.b')],
  },
  {
    icon: '⚙️',
    title: t('tour.p6.title'),
    color: '#5f9e57',
    paragraphs: [t('tour.p6.a'), t('tour.p6.b')],
  },
];

/** Welcome dialog. */
export class TourPresenter extends ChildPresenter<RestrictedPresenter, TourScope> {
  /** A field: the owner hands it over in show() (the tour has no keys of its own) and release() uses it to remove the dialog. */
  private dialogSlot: ScopeSlot = NOOP_VOID;

  /** @param owner - The shell: closes the tour (`closeTour`), releases it and updates the address. */
  constructor(owner: RestrictedPresenter) {
    // new object: outside the journal (NEW_SCOPE_NOTE in modules/links.ts)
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

  /** Shows the page in the dialog; the slot comes from the shell on every trip (rule 1). */
  show(page: number, dialogSlot: ScopeSlot): void {
    this.dialogSlot = dialogSlot;
    this.scope.page = Math.min(Math.max(page, 1), TOUR_PAGE_COUNT);
    this.dialogSlot(this.scope);
  }

  override release(): void {
    // rule 12, but only if the slot is still its own: a screen dialog may have taken it afterwards
    if (this.owner.app.scope.dialog === this.scope) this.dialogSlot(undefined);
    super.release();
  }

  protected async onPage(page: number): Promise<void> {
    if (!Number.isInteger(page) || page < 1 || page > TOUR_PAGE_COUNT || page === this.scope.page) return;
    this.scope.page = page;
    this.updateHistory(); // same face: no flip (rule 7)
  }
}
