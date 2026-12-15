import { Revision } from '@/components/Revision';
import { en } from '@/lib/i18n';
import './revision.css';

export const metadata = { title: en.navRevision, robots: { index: false, follow: false } };

export default function RevisionPage() {
  return <Revision />;
}
