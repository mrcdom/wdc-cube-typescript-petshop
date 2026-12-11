/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope of the tour (Welcome, a shell dialog): the pages and the current one.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';

/** Tour pages. */
export const TOUR_PAGE_COUNT = 6;

/** A tour page. */
export interface TourPage {
  /** Icon (one character). */
  icon: string;
  title: string;
  /** Text, in paragraphs. */
  paragraphs: readonly string[];
  /** Background color of the icon. */
  color: string;
}

/** Welcome dialog (over the current screen). */
@Observable
export class TourScope extends Scope {
  /** Window title. */
  @observe() title = t('tour.title');
  @observe() pages: readonly TourPage[] = [];
  /** Page (from the address), from 1. */
  @observe() page = 1;

  /** Goes to the page (from 1). */
  onPage = Scope.ASYNC_ACTION_NUMBER;
  /** Closes the dialog (the screen behind remains). */
  onClose = Scope.ASYNC_ACTION;

  get isLast(): boolean {
    return this.page >= this.pages.length;
  }

  /** "2 de 6". */
  get pageLabel(): string {
    return t('tour.pageOf', { page: this.page, count: this.pages.length });
  }
}
