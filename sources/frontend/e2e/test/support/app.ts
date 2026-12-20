/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop as a user drives it: open the build, sign in, go to a section; and the demo API's state, read as the
 * page reads the API (the service worker, or the router in the page).
 */
import { expect, type Locator, type Page } from '@playwright/test';
import type { Texts } from './texts';

/** Which self-contained build a test opens. */
export type Build = 'served' | 'disk';

/** The menu's sections (`sections.<key>` in the catalogs). */
export type Section =
  | 'dashboard'
  | 'schedule'
  | 'customers'
  | 'pets'
  | 'pos'
  | 'sales'
  | 'cash'
  | 'services'
  | 'products'
  | 'stock'
  | 'suppliers'
  | 'campaigns'
  | 'reports'
  | 'breeds'
  | 'settings';

/** The search side, as `GET /api/_demo/state` reports it. */
export interface SearchState {
  engine: string;
  state: string;
  indexes: { index: string; documents: number }[];
}

/** What `GET /api/_demo/state` answers (the part the tests read). */
export interface DemoState {
  counts: Record<string, number>;
  search: SearchState | null;
}

export class App {
  constructor(
    readonly page: Page,
    readonly build: Build,
    readonly texts: Texts,
    private readonly url: string,
  ) {}

  /** The page's main region (the sign-in, or the section's body). */
  get main(): Locator {
    return this.page.getByRole('main');
  }

  /** The section's title. */
  get title(): Locator {
    return this.main.getByRole('heading', { level: 1 });
  }

  /** The line below the title (the lists' totals). */
  get subtitle(): Locator {
    return this.title.locator('xpath=following-sibling::p[1]');
  }

  /** The list's total, from the line below the title, once it is written (while loading, it says so). */
  async total(): Promise<number> {
    let total = NaN;
    await expect(async () => {
      const text = (await this.subtitle.innerText()).split('·')[0]!;
      expect(text).toMatch(/\d/);
      total = this.texts.parseNumber(text);
    }).toPass();
    return total;
  }

  /** Opens the build, at the sign-in. */
  async open(): Promise<void> {
    await this.page.goto(this.url);
    await expect(this.page.getByRole('button', { name: this.texts.t('account.signIn') })).toBeVisible();
  }

  /** Opens the build and signs in; waits for the shell and its first section (the dashboard). */
  async signIn(login = 'ana', password = 'petshop'): Promise<void> {
    await this.open();
    const { t } = this.texts;
    await this.page.getByRole('textbox', { name: t('account.user') }).fill(login);
    await this.page.getByRole('textbox', { name: t('account.password') }).fill(password);
    await this.page.getByRole('button', { name: t('account.signIn') }).click();
    await expect(this.page.getByRole('navigation', { name: t('shell.sections') })).toBeVisible();
    await expect(this.title).toHaveText(t('dashboard.title'));
  }

  /** Goes to a section through the menu and waits for its title. */
  async section(section: Section, title: string | RegExp = this.texts.t(`sections.${section}`)): Promise<void> {
    const { t } = this.texts;
    await this.page
      .getByRole('navigation', { name: t('shell.sections') })
      .getByRole('link', { name: t(`sections.${section}`), exact: true })
      .click();
    await expect(this.title).toHaveText(title);
  }

  /** The demo API's state. */
  async demoState(): Promise<DemoState> {
    // relative to the page: the served build's service worker and the disk build's router both answer `api/...`
    return this.page.evaluate(async () => {
      const response = await fetch('api/_demo/state');
      if (!response.ok) throw new Error(`GET api/_demo/state: ${response.status}`);
      return (await response.json()) as DemoState;
    });
  }

  /** Waits for the search index built in the background at each start of the API. */
  async searchReady(): Promise<SearchState> {
    await expect.poll(async () => (await this.demoState()).search?.state, { timeout: 30_000 }).toBe('ready');
    return (await this.demoState()).search!;
  }
}
