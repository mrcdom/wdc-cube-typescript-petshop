/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O contrato das funções que o presenter dono entrega a um componente (presenter filho).
 */

/**
 * Função do presenter dono que o componente chama DENTRO de uma ação dele (`this.action`). A guarda é
 * a do componente: uma exceção aqui vai ao `unexpected` do componente, que a repassa ao dono, e o
 * tratamento visual é o de qualquer ação.
 *
 * Por isso o dono passa uma função comum, sem `this.action` próprio: uma ação não pode aguardar outra
 * depois de um `await` (a fila de ações do wdc-cube travaria). E o componente nunca a chama fora de
 * uma ação dele — `presentation-test/src/component-guards.test.ts` confere cada componente.
 */
export type OwnerHandler<A extends unknown[] = []> = (...args: A) => Promise<void>;
