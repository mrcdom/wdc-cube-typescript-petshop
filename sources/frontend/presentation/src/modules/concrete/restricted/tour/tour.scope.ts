/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scope do tour (Boas-vindas, diálogo da casca): as páginas e a atual.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';

/** Páginas do tour. */
export const TOUR_PAGE_COUNT = 6;

/** Uma página do tour. */
export interface TourPage {
  /** Ícone (um caractere). */
  icon: string;
  title: string;
  /** Texto, em parágrafos. */
  paragraphs: readonly string[];
  /** Cor de fundo do ícone. */
  color: string;
}

/** Diálogo boas-vindas (sobre a tela atual). */
@Observable
export class TourScope extends Scope {
  /** Título da janela. */
  @observe() title = t('tour.title');
  @observe() pages: readonly TourPage[] = [];
  /** Página (do endereço), a partir de 1. */
  @observe() page = 1;

  /** Vai à página (a partir de 1). */
  onPage = Scope.ASYNC_ACTION_NUMBER;
  /** Fecha o diálogo (a tela de trás continua). */
  onClose = Scope.ASYNC_ACTION;

  get isLast(): boolean {
    return this.page >= this.pages.length;
  }

  /** "2 de 6". */
  get pageLabel(): string {
    return t('tour.pageOf', { page: this.page, count: this.pages.length });
  }
}
