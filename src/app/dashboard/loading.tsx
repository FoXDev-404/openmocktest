import { catalogCopy } from '@/lib/i18n';
export default function Loading() {
  return (
    <p role="status" className="py-14 text-center font-bold">
      {catalogCopy.loading}
    </p>
  );
}
