import type { ReactNode } from 'react';
import { ToolShell } from '@/components/boffmedia/ui/tools';

export default function HytaleLayout({ children }: { children: ReactNode }) {
  return <ToolShell slug="hytale">{children}</ToolShell>;
}
