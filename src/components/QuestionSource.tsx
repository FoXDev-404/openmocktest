import { questionSourceCopy } from '@/lib/i18n';
import type { Lang, QuestionProvenance } from '@/types/domain';

export function QuestionSource({
  lang,
  provenance,
}: {
  lang: Lang;
  provenance: QuestionProvenance | undefined;
}) {
  if (!provenance) return null;
  return (
    <span className="inline-block rounded-md border border-[var(--study-line)] px-2 py-0.5 text-xs font-semibold">
      {questionSourceCopy[lang][provenance]}
    </span>
  );
}
