import type { Metadata } from 'next';
import { routeTitleCopy } from '@/lib/i18n';

export const metadata: Metadata = {
  title: routeTitleCopy.en.dashboard,
  robots: { index: false, follow: false },
};
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
