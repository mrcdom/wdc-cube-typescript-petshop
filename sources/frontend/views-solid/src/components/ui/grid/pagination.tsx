/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Paginação das listas paginadas no servidor.
 */
import { type Element } from 'solid-js';
import { I18n, t } from 'petshop-frontend-presentation/i18n';
import { Icon } from '../icon/icon';

export type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  disabled?: boolean;
};

/** Paginação: "1–25 de 2.400" e primeira / anterior / página x de y / próxima / última. */
export function Pagination(props: PaginationProps): Element {
  const pages = () => Math.max(1, Math.ceil(props.total / props.pageSize));
  const from = () => (props.total === 0 ? 0 : (props.page - 1) * props.pageSize + 1);
  const to = () => Math.min(props.total, props.page * props.pageSize);
  const fmt = (n: number) => I18n.INSTANCE.number(n);
  const go = (page: number) => {
    const target = Math.min(pages(), Math.max(1, page));
    if (target !== props.page) props.onPage(target);
  };
  const first = () => props.disabled || props.page <= 1;
  const last = () => props.disabled || props.page >= pages();
  return (
    <nav class="pagination" aria-label={t('components.ui.pagination')}>
      <span class="pagination-range">
        {t('components.ui.pageRange', { from: fmt(from()), to: fmt(to()), total: fmt(props.total) })}
      </span>
      <div class="spacer" />
      <button type="button" class="icon-btn" aria-label={t('components.ui.firstPage')} disabled={first()} onClick={() => go(1)}>
        <Icon name="chevrons-left" size={16} />
      </button>
      <button type="button" class="icon-btn" aria-label={t('components.ui.previousPage')} disabled={first()} onClick={() => go(props.page - 1)}>
        <Icon name="chevron-left" size={16} />
      </button>
      <span class="pagination-page">
        {t('components.ui.pageOf', { page: fmt(props.page), pages: fmt(pages()) })}
      </span>
      <button type="button" class="icon-btn" aria-label={t('components.ui.nextPage')} disabled={last()} onClick={() => go(props.page + 1)}>
        <Icon name="chevron-right" size={16} />
      </button>
      <button type="button" class="icon-btn" aria-label={t('components.ui.lastPage')} disabled={last()} onClick={() => go(pages())}>
        <Icon name="chevrons-right" size={16} />
      </button>
    </nav>
  );
}
