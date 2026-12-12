'use client';
import { catalogCopy, hubCopy } from '@/lib/i18n';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-4xl space-y-4 py-14 text-center">
      <h1 className="text-2xl font-bold">{catalogCopy.failure}</h1>
      <button className="rounded-xl bg-navy-800 px-4 py-2 text-white" onClick={reset}>
        {hubCopy.retry}
      </button>
    </main>
  );
}
