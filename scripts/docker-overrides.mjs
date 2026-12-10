/*
 * Só dentro da imagem do Docker: acrescenta ao pnpm-workspace.yaml um `overrides` que troca cada biblioteca do
 * framework pelo pacote de `vendor/` (feito por `pnpm docker:prepare`). Vale para os `link:` dos pacotes e para as
 * dependências entre as próprias bibliotecas.
 */
import { appendFileSync, readdirSync } from 'node:fs';

const packages = readdirSync('vendor').filter((file) => file.endsWith('.tgz'));
if (!packages.length) throw new Error('vendor/ vazio: rode `pnpm docker:prepare` antes do build');
appendFileSync(
  'pnpm-workspace.yaml',
  `\n# (imagem do Docker) bibliotecas do framework empacotadas em vendor/\noverrides:\n${packages.map((file) => `  ${file.slice(0, -4)}: file:./vendor/${file}`).join('\n')}\n`,
);
