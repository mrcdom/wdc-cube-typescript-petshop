/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { Button } from '../../../../components/ui';

export const linkAction = (label: string, run: () => void) => (
  <Button size="sm" variant="ghost" onClick={run}>
    {label}
  </Button>
);
