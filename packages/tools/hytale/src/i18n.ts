import { useMemo } from 'react';
import { useRootT } from '@boffmedia/ui/i18n';

export function useHytaleT() {
  const translate = useRootT();
  return useMemo(() => (key: string, values?: Record<string, string | number | Date>) => translate(`tools.hytale.${key}`, values), [translate]);
}
