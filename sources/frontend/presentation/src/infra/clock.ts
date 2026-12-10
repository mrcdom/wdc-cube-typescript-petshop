/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O relógio da aplicação: a fonte única de "agora" e de "hoje". O dia é o LOCAL, o mesmo da API (que
 * roda no service worker, no mesmo navegador). Os testes trocam a fonte com `use()`.
 *
 * A virada do dia não é observada aqui: quem a percebe é o presenter da aplicação
 * (`RootPresenter.checkDay`), chamado pelo renderer quando a pessoa volta ou age. Assim cada aplicação
 * tem os seus assinantes, e o relógio continua uma função pura do tempo.
 */
import { localIsoDate, localIsoMinute } from '../domain/format';

const SYSTEM = (): Date => new Date();

/** Relógio da aplicação. */
export class Clock {
  /** A instância usada pela apresentação (os testes trocam a fonte). */
  static readonly INSTANCE = new Clock();

  #source: () => Date = SYSTEM;

  /** Agora. */
  now(): Date {
    return this.#source();
  }

  /** Hoje (`AAAA-MM-DD`, dia local). */
  today(): string {
    return localIsoDate(this.now());
  }

  /** Agora, no formato das datas e horas da API (`AAAA-MM-DDTHH:MM`, local). */
  minute(): string {
    return localIsoMinute(this.now());
  }

  /** Troca a fonte do tempo (testes); sem argumento, volta ao relógio do sistema. */
  use(source?: () => Date): void {
    this.#source = source ?? SYSTEM;
  }
}
