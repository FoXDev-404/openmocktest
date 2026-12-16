import { redirect } from 'next/navigation';
import { progressTabHref } from '@/lib/dashboard-progress';

export default function Page(): never {
  redirect(progressTabHref('subject-wise'));
}
