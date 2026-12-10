/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scopes da casca da loja: cabeçalho (usuário, unidade), menu de seções e o corpo.
 */
import { Observable, observe, Scope } from 'wdc-cube';

/** Item do menu de seções. */
@Observable
export class NavItemScope extends Scope {
  @observe() label = '';
  /** Nome do ícone (o renderer desenha). */
  @observe() icon = '';
  /** A seção à mostra. */
  @observe() current = false;

  onSelect = Scope.ASYNC_ACTION;
}

/** Opção do seletor de unidade. */
export interface UnitOption {
  /** Id da unidade. */
  id: number;
  /** Rótulo ("São Paulo (SP)"). */
  label: string;
}

/** A casca da loja. */
@Observable
export class RestrictedScope extends Scope {
  @observe() userName = '';
  @observe() userInitials = '';
  /** Matiz do avatar (0–359). */
  @observe() userHue = 0;
  @observe() profileLabel = '';
  /** Unidades do usuário. */
  @observe() units: UnitOption[] = [];
  /** Unidade em que se trabalha. */
  @observe() unitId = 0;
  /** Menu de seções (só as do perfil). */
  @observe() menu: NavItemScope[] = [];
  /** A tela da seção. */
  @observe() body?: Scope;
  /** Menu de seções aberto (ícones e nomes) ou recolhido (só ícones); preferência guardada no navegador. */
  @observe() menuExpanded = true;

  onSelectUnit = Scope.ASYNC_ACTION_NUMBER;
  onSignOut = Scope.ASYNC_ACTION;
  onOpenTour = Scope.ASYNC_ACTION;
  /** Abre ou recolhe o menu de seções. */
  onToggleMenu = Scope.ASYNC_ACTION;

  /** Quem está, para leitura ("Ana Ribeiro · Gerente"). */
  get userLabel(): string {
    return `${this.userName} · ${this.profileLabel}`;
  }

  /** Posição da unidade atual em `units` (o seletor trabalha por posição). */
  get unitIndex(): number {
    return this.units.findIndex((unit) => unit.id === this.unitId);
  }
}
