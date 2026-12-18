import { toolGuides } from '@/lib/i18n';

export function PracticeGuide({ tool }: { tool: keyof typeof toolGuides }) {
  const guide = toolGuides[tool];
  return (
    <section lang="en" className="site-card mt-6 space-y-4 p-5 text-sm sm:p-7" aria-labelledby="practice-guide-title">
      <h2 id="practice-guide-title" className="font-display text-lg font-bold">{guide.title}</h2>
      {guide.sections.map(({ heading, text }) => (
        <div key={heading} className="space-y-1.5">
          <h3 className="font-semibold">{heading}</h3>
          <p className="max-w-3xl leading-relaxed text-[var(--site-muted)]">{text}</p>
        </div>
      ))}
    </section>
  );
}
