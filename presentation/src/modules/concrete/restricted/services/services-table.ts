/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A tabela de preços dos serviços: as categorias (vocabulário fechado do endereço), as colunas
 * editáveis e a montagem das linhas (valores em reais, como a grade os edita).
 */
import { t } from '../../../../i18n/i18n';
import { SIZES, type AnimalSize, type Service } from '../../../../domain/index';

/** Categorias de serviço que o endereço aceita (as mesmas da API). */
export const SERVICE_CATEGORY_IDS = ['banho', 'tosa', 'banho_tosa', 'estetica', 'consulta', 'vacina', 'hospedagem'] as const;

/** Categoria de serviço. */
export type ServiceCategoryId = (typeof SERVICE_CATEGORY_IDS)[number];

/** Campos que a tabela edita: a duração e o preço de cada porte. */
export const EDITABLE_FIELDS = ['minutes', ...SIZES] as const;

/** Campo editável da tabela. */
export type ServiceField = (typeof EDITABLE_FIELDS)[number];

/** Nome de cada porte, para o título da coluna. */
export const SIZE_LABELS: Record<AnimalSize, string> = {
  get P() {
    return t('services.sizes.P');
  },
  get M() {
    return t('services.sizes.M');
  },
  get G() {
    return t('services.sizes.G');
  },
  get GG() {
    return t('services.sizes.GG');
  },
};

/** Uma alteração ainda não gravada. */
export interface ServiceEdit {
  minutes?: number;
  prices?: Partial<Record<AnimalSize, number>>;
}

/** Linha da tabela: preços em reais (como a grade edita) e as células alteradas. */
export interface ServiceGridRow {
  id: number;
  name: string;
  category: string;
  categoryName: string;
  color: string;
  minutes: number;
  P: number;
  M: number;
  G: number;
  GG: number;
  /** Campos com alteração não gravada (a grade os destaca). */
  changed: ServiceField[];
}

/** A linha de um serviço, com as alterações pendentes por cima. */
export function serviceGridRow(service: Service, categoryName: string, edit: ServiceEdit | undefined): ServiceGridRow {
  const changed: ServiceField[] = [];
  const price = (size: AnimalSize) => {
    const cents = edit?.prices?.[size];
    if (cents !== undefined && cents !== service.prices[size]) changed.push(size);
    return (cents ?? service.prices[size]) / 100;
  };
  const minutes = edit?.minutes ?? service.minutes;
  if (minutes !== service.minutes) changed.push('minutes');
  return {
    id: service.id,
    name: service.name,
    category: service.category,
    categoryName,
    color: service.color,
    minutes,
    P: price('P'),
    M: price('M'),
    G: price('G'),
    GG: price('GG'),
    changed,
  };
}

/** Duração para leitura ("1h 30min", "45 min"). */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return t('services.minutes', { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? t('services.hoursMinutes', { hours, minutes: rest }) : t('services.hours', { hours });
}
