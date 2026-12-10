/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Scope de `/loja/tutores/ficha/excluir` (Excluir tutor): a confirmação.
 */
import { Observable, observe, Scope } from 'wdc-cube';
import type { CustomerDetailScope } from '../customer-detail.scope';

/** Diálogo excluir tutor (`/loja/tutores/ficha/excluir`). */
@Observable
export class CustomerDeleteScope extends Scope {
  /** Título da janela. */
  @observe() title = 'Excluir tutor';
  /** Tutor (do endereço). */
  @observe() customer?: number;
  /**
   * O cabeçalho da ficha por baixo do diálogo: o nome e a contagem de pets são lidos dele, e não
   * copiados — num link colado, a ficha ainda está carregando quando o diálogo abre.
   */
  @observe() card?: CustomerDetailScope;
  @observe() deleting = false;
  /** O perfil pode excluir. */
  @observe() allowed = false;
  /** A exclusão foi recusada (mantida: explica a falha, regra 18). */
  @observe({ kept: true }) error?: string;

  /** Exclui de vez. */
  onConfirm = Scope.ASYNC_ACTION;
  /** Fecha o diálogo (volta à ficha, sem recarregar). */
  onClose = Scope.ASYNC_ACTION;

  /** Nome do tutor. */
  get name(): string {
    return this.card?.name ?? '';
  }

  get petCount(): number {
    return this.card?.petCount ?? 0;
  }

  /** O texto da pergunta. */
  get question(): string {
    const who = this.name || 'este tutor';
    const pets = this.petCount === 0 ? '' : this.petCount === 1 ? ' e o pet dele' : ` e os ${this.petCount} pets dele`;
    return `Excluir ${who}${pets}? Vacinas e prontuário dos pets também são apagados. Não dá para desfazer.`;
  }
}
