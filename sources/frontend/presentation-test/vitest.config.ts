import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'petshop-frontend-presentation-test',
    // Sem DOM: a apresentação não toca em documento. Precisar de um aqui seria vazamento da view.
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // A apresentação é consumida compilada (lib/), como no renderer: compila antes (incremental).
    globalSetup: ['./global-setup.ts'],
    // os testes de tutores e pets sobem a API em processo (semente inteira) e rodam junto com a suíte da API: o prazo
    // padrão de 5 s mede a carga da máquina, não a apresentação
    testTimeout: 30_000,
  },
});
