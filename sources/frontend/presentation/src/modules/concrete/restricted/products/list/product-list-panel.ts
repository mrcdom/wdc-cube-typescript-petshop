/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product list's panel — the category tree and the tag cloud with their counts — as a collaborator of the
 * {@link ProductListPresenter}, in the manner of the POS's `PosSearch`.
 *
 * Who changes the scope: this collaborator RECEIVES the list's scope, explicitly in the constructor, and writes to it
 * only the panel's part (`facets`, `categories`, `tags`). The actions belong to the presenter, which calls the methods
 * here from within its turn; the answers come in through the presenter's `deliver` (rule 19). Its own state (the
 * filters whose facets are in hand, their ticket, the support tables) is cache, outside the journal: the ticket only
 * counts up (rule 18).
 */
import { t } from '../../../../../i18n/i18n';
import { apiSession } from '../../../../../infra/index';
import type { ProductsPresenter, ProductsWhere } from '../products.presenter';
import { productFacetsQuery } from '../products.query';
import type { CategoryRow, TagRow } from '../products.types';
import { categoryOptionsOf, tagOptionsOf } from './product-facets';
import { facetFiltersOf, facetsSignature, tagsMarked } from './product-list-filters';
import type { ProductListScope } from './product-list.scope';

/** What the panel uses from the presenter: the turn for the answers, the failure notice and the chosen tags. */
export interface ProductListPanelHost {
  deliver<T>(answer: PromiseLike<T>, apply: (value: T) => unknown, fail?: (caught: unknown) => unknown): Promise<void>;
  unexpected(message: string, caught: unknown): void;
  /** The tags chosen now (the concept's). */
  selectedTags(): readonly string[];
}

/** The list's panel: the facets of the filters over the catalog's categories and tags. */
export class ProductListPanel {
  // the filters whose facets are in hand (or on the way); their ticket (rule 6)
  private facetsFor: string | undefined;
  private facetsPending = 0;
  // the support tables as they came (the counts are drawn over them)
  private categoryRows: CategoryRow[] = [];
  private tagRows: TagRow[] = [];

  constructor(
    private readonly host: ProductListPanelHost,
    private readonly scope: ProductListScope,
  ) {}

  /** The catalog changed: the facets in hand no longer count. */
  forget(): void {
    this.facetsFor = undefined;
  }

  /**
   * Requests the facets of the filters, unless those are in hand (or on the way): beside the page, through the
   * queue, the newest winning. A failure drops the counts (the panel shows the catalog's), never the grid.
   */
  reloadFacets(where: ProductsWhere, unitId: number | undefined): void {
    const signature = facetsSignature(where, unitId);
    if (signature === this.facetsFor) return;
    this.facetsFor = signature;
    const token = ++this.facetsPending;
    const answer = productFacetsQuery(facetFiltersOf(where, unitId))
      .run(apiSession())
      .then((outcome) => outcome.facets);
    void this.host.deliver(
      answer,
      (facets) => {
        if (token !== this.facetsPending) return;
        this.scope.facets = facets;
        this.showCounts();
      },
      () => {
        if (token !== this.facetsPending) return;
        this.facetsFor = undefined;
        this.scope.facets = undefined;
        this.showCounts();
      },
    );
  }

  /** Categories and tags (from the concept, read once). */
  loadLookups(concept: ProductsPresenter | undefined): void {
    if (!concept) return;
    void this.host.deliver(
      Promise.all([concept.categories(), concept.tags()]),
      ([categories, tags]) => this.showLookups(categories, tags),
      (caught) => this.host.unexpected(t('products.list.lookupsFailed'), caught),
    );
  }

  /** The chosen tags, marked in the cloud (a new list only if it changed). */
  markTags(selected: readonly string[]): void {
    const tags = tagsMarked(this.scope.tags, selected);
    if (tags) this.scope.tags = tags;
  }

  private showLookups(categories: CategoryRow[], tags: TagRow[]): void {
    this.categoryRows = categories;
    this.tagRows = tags;
    this.showCounts();
  }

  /** The tree and the cloud with the counts in hand: the facets', or the catalog's before them. */
  private showCounts(): void {
    this.scope.categories = categoryOptionsOf(this.categoryRows, this.scope.facets);
    this.scope.tags = tagOptionsOf(this.tagRows, this.scope.facets, this.host.selectedTags());
  }
}
