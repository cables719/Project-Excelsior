import type { Metadata } from 'next';
import { CommandCenter } from '@/components/CommandCenter';

export const metadata: Metadata = {
  title: 'Command Center Draft | Excelsior',
  description: 'A local concept draft for a less chat-centered Excelsior experience.',
  robots: { index: false, follow: false },
};

export default function CommandCenterPage() {
  return <CommandCenter isDraft />;
}
