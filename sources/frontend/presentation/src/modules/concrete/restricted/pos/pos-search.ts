/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A busca do PDV e o catálogo de serviços, como colaborador do {@link PosPresenter}.
 *
 * Decisão sobre quem muda o scope: este colaborador RECEBE o scope do presenter, explicitamente no
 * construtor, e escreve nele só a parte da busca (`results`, `searching`, `shortcuts`, o aviso de
 * falha). As ações continuam sendo do presenter (`this.action(...)`), que chama os métodos daqui de
 * dentro da sua vez; as respostas fora da vez entram pelo `deliver` do presenter (regra 19). O estado
 * próprio (fichas, o texto a que o resultado responde, o catálogo) é o mesmo que o presenter guardava
 * fora do diário: fichas só contam para cima (regra 18) e o resto é cache, não identidade.
 */
import type { AnimalSize, Service } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { apiFailureMessage } from '../sales/sale-tasks';
import { fetchServices, searchProducts } from './pos-api';
import { MIN_SEARCH, resultsResized, searchResultsOf } from './pos-cart';
import { serviceHitOf, shortcutsOf, type PosProductHit, type SearchHit } from './pos-lines';
import type { PosScope } from './pos.scope';

/** O que a busca usa do presenter: a vez para as respostas e a unidade da casca. */
export interface PosSearchHost {
  deliver<T>(answer: PromiseLike<T>, apply: (value: T) => unknown, fail?: (caught: unknown) => unknown): Promise<void>;
  unitId(): number;
}

/** Busca do PDV (produtos e serviços de balcão) e atalhos de serviços. */
export class PosSearch {
  private pending = 0;
  /** O texto (aparado) a que {@link PosScope.results} responde: o Enter confere antes de pôr o primeiro. */
  private resultsFor = '';
  /** O catálogo de serviços (carregado uma vez). */
  private services: Service[] = [];

  constructor(
    private readonly host: PosSearchHost,
    private readonly scope: PosScope,
  ) {}

  /**
   * Busca sem segurar a vez: a resposta chega por `deliver` (regra 19), e o caixa pode continuar
   * mexendo no carrinho enquanto ela não vem. A ficha descarta a resposta de uma digitação velha.
   */
  search(text: string): void {
    const token = ++this.pending;
    const query = text.trim();
    if (query.length < MIN_SEARCH) {
      this.show(query, []);
      return;
    }
    this.scope.searching = true;
    void this.host.deliver(
      searchProducts(this.host.unitId(), query),
      (page) => {
        if (token !== this.pending) return; // digitação mais nova venceu (regra 6)
        this.show(query, page.items);
      },
      (caught) => {
        if (token === this.pending) this.fail(caught);
      },
    );
  }

  /**
   * Garante que o resultado à mostra é o de `query`, buscando agora se não é (quem chama já tem a
   * vez). Devolve `false` se não há resultado dele para usar (texto curto, corrida perdida, falha).
   */
  async ensureFor(query: string): Promise<boolean> {
    if (query === this.resultsFor) return true;
    const token = ++this.pending; // a busca da pausa, se ainda vier, fica quieta
    if (query.length < MIN_SEARCH) {
      this.show(query, []);
      return false;
    }
    this.scope.searching = true;
    try {
      const page = await searchProducts(this.host.unitId(), query);
      if (token !== this.pending) return false;
      this.show(query, page.items);
      return true;
    } catch (caught) {
      if (token === this.pending) this.fail(caught);
      return false;
    }
  }

  /** O serviço de um atalho, como item da busca, no porte escolhido. */
  serviceHit(serviceId: number): SearchHit | undefined {
    const service = this.services.find((candidate) => candidate.id === serviceId);
    return service ? serviceHitOf(service, this.scope.size) : undefined;
  }

  /** O porte mudou: atalhos e serviços da busca no preço dele. */
  resize(size: AnimalSize): void {
    this.scope.shortcuts = shortcutsOf(this.services, size);
    this.scope.results = resultsResized(this.scope.results, this.services, size);
  }

  /** Serviços (atalhos e busca): uma vez, depois do flip. */
  loadServices(): void {
    void this.host.deliver(
      fetchServices(),
      (services) => {
        this.services = services;
        this.scope.shortcuts = shortcutsOf(services, this.scope.size);
      },
      (caught) => {
        // sem o catálogo de serviços, o PDV segue só com produtos
        if (apiFailureMessage(caught) === undefined) throw caught;
      },
    );
  }

  /** O resultado da busca de `query`. */
  private show(query: string, items: readonly PosProductHit[]): void {
    this.resultsFor = query;
    this.scope.searching = false;
    this.scope.results = searchResultsOf(query, items, this.services, this.scope.size);
  }

  private fail(caught: unknown): void {
    this.scope.searching = false;
    const message = apiFailureMessage(caught);
    if (message === undefined) throw caught;
    this.resultsFor = '';
    this.scope.results = [];
    this.scope.notice = t('pos.searchFailed', { message });
  }
}
