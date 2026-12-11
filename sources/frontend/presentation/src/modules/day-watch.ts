/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A virada do dia: guarda o último dia visto e avisa quem assinou quando ele muda. O
 * {@link RootPresenter} tem uma e a oferece às telas (`watchDay`, `checkDay`). Não é estado de
 * navegação nem de tela: fica fora do diário, como estava na raiz.
 */

/** Assinaturas da virada do dia. */
export class DayWatch {
  /** Quem quer saber da virada do dia (as telas que mostram "hoje"). */
  private readonly watchers = new Set<(today: string) => void>();

  /** `day`: o dia em que a aplicação está ao partir. */
  constructor(private day: string) {}

  /** Assina; devolve o cancelamento. */
  watch(listener: (today: string) => void): () => void {
    this.watchers.add(listener);
    return () => this.watchers.delete(listener);
  }

  /** Confere `today` contra o último dia visto e, se virou, avisa os assinantes. */
  check(today: string): void {
    if (today === this.day) return;
    this.day = today;
    for (const listener of [...this.watchers]) listener(today);
  }
}
