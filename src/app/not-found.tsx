import { catalogCopy } from '@/lib/i18n';
import { ROUTES } from '@/config/routes';
export default function NotFound() {
  return (
    <main className="mx-auto max-w-4xl space-y-4 py-14 text-center">
      <h1 className="text-2xl font-bold">{catalogCopy.missing}</h1>
      <a className="font-bold text-blue-700" href={ROUTES.home}>
        {catalogCopy.home}
      </a>
    </main>
  );
}
