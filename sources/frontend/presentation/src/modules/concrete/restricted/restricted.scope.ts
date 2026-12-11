/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scopes of the store's shell: header (user, unit), sections menu and the body.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Item of the sections menu. */
@Observable
export class NavItemScope extends Scope {
  @observe() label = '';
  /** Icon name (the renderer draws it). */
  @observe() icon = '';
  /** The section on show. */
  @observe() current = false;

  onSelect = Scope.ASYNC_ACTION;
}

/** Option of the unit picker. */
export interface UnitOption {
  /** Unit id. */
  id: number;
  /** Label ("São Paulo (SP)"). */
  label: string;
}

/** The store's shell. */
@Observable
export class RestrictedScope extends Scope {
  @observe() userName = '';
  @observe() userInitials = '';
  /** Avatar hue (0–359). */
  @observe() userHue = 0;
  @observe() profileLabel = '';
  /** The user's units. */
  @observe() units: UnitOption[] = [];
  /** Unit being worked in. */
  @observe() unitId = 0;
  /** Sections menu (only the profile's). */
  @observe() menu: NavItemScope[] = [];
  /** The section's screen. */
  @observe() body?: Scope;
  /** Sections menu open (icons and names) or collapsed (icons only); a preference stored in the browser. */
  @observe() menuExpanded = true;

  onSelectUnit = Scope.ASYNC_ACTION_NUMBER;
  onSignOut = Scope.ASYNC_ACTION;
  onOpenTour = Scope.ASYNC_ACTION;
  /** Opens or collapses the sections menu. */
  onToggleMenu = Scope.ASYNC_ACTION;

  /** Who is here, for display ("Ana Ribeiro · Gerente"). */
  get userLabel(): string {
    return `${this.userName} · ${this.profileLabel}`;
  }

  /** Position of the current unit in `units` (the picker works by position). */
  get unitIndex(): number {
    return this.units.findIndex((unit) => unit.id === this.unitId);
  }
}
