/*
 * Only inside the Docker image: appends to pnpm-workspace.yaml an `overrides` that swaps each framework library
 * for the package in `vendor/` (made by `pnpm docker:prepare`). It applies to the packages' `link:` entries and to the
 * dependencies between the libraries themselves.
 */
import { appendFileSync, readdirSync } from 'node:fs';

const packages = readdirSync('vendor').filter((file) => file.endsWith('.tgz'));
if (!packages.length) throw new Error('vendor/ is empty: run `pnpm docker:prepare` before the build');
appendFileSync(
  'pnpm-workspace.yaml',
  `\n# (Docker image) framework libraries packed in vendor/\noverrides:\n${packages.map((file) => `  ${file.slice(0, -4)}: file:./vendor/${file}`).join('\n')}\n`,
);
