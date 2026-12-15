import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { EXAM_HUBS } from '@/config/exams';
import { pyqPaperPath, testPath } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { formatMarkNumber } from '@/lib/cbt';
import { datasetSlug } from '@/lib/validators/dataset';
import { loadPublishedTestRouteInfo } from '@/server/papers';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ examSlug: string; paperSlug: string }>;
}): Promise<Metadata> {
  const { examSlug, paperSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedPaper = datasetSlug.safeParse(paperSlug);
  if (!parsedExam.success || !parsedPaper.success) {
    return { title: 'PYQ CBT Paper', robots: { index: false, follow: false } };
  }
  if (parsedExam.data === 'rrb-ntpc') {
    return { title: 'RRB NTPC PYQ CBT Paper', robots: { index: false, follow: false } };
  }
  const hub = EXAM_HUBS.find((item) => item.id === parsedExam.data);
  const path = pyqPaperPath(parsedExam.data, parsedPaper.data);
  const testSlug = `${parsedExam.data}-${parsedPaper.data}`;
  const info = await loadPublishedTestRouteInfo(testSlug);
  const lang = info?.language ?? (parsedPaper.data.endsWith('-hi') ? 'hi' : 'en');
  const title = info
    ? lang === 'hi'
      ? info.titleHi
      : info.titleEn
    : `${hub?.name ?? parsedExam.data.toUpperCase()} Previous Year Paper`;
  const durationMin = info ? Math.max(1, Math.round(info.durationSec / 60)) : 90;
  const description = info
    ? lang === 'hi'
      ? `${title}: ${info.totalQuestions} प्रश्न, ${durationMin} मिनट, +${formatMarkNumber(Number(info.marksCorrect))} / -${formatMarkNumber(Number(info.marksWrong))} अंकन। बिना लॉगिन मुफ्त CBT अभ्यास।`
      : `${title}: ${info.totalQuestions} questions, ${durationMin} minutes, +${formatMarkNumber(Number(info.marksCorrect))} / -${formatMarkNumber(Number(info.marksWrong))} marking. Free zero-OTP CBT practice.`
    : `Practice ${title} free in our zero-OTP CBT exam interface.`;

  return buildPageMetadata({ title, description, path, noindex: true });
}

export default async function PyqPaperCbtPage({
  params,
}: {
  params: Promise<{ examSlug: string; paperSlug: string }>;
}) {
  const { examSlug, paperSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedPaper = datasetSlug.safeParse(paperSlug);
  if (!parsedExam.success || !parsedPaper.success) notFound();
  if (parsedExam.data === 'rrb-ntpc') {
    permanentRedirect(pyqPaperPath('rrb-ntpc', parsedPaper.data));
  }
  if (!EXAM_HUBS.some((hub) => hub.id === parsedExam.data)) notFound();

  const testSlug = `${parsedExam.data}-${parsedPaper.data}`;
  const info = await loadPublishedTestRouteInfo(testSlug);
  if (info && info.kind !== 'pyq_shift' && info.kind !== 'pyq_subject') {
    permanentRedirect(testPath(info));
  }
  const initialLang = info?.language ?? (parsedPaper.data.endsWith('-hi') ? 'hi' : 'en');

  return (
    <>
      {initialLang === 'hi' && <script>{`document.documentElement.lang='hi';`}</script>}
      <CbtPageClient examSlug={parsedExam.data} testSlug={testSlug} initialLang={initialLang} />
    </>
  );
}
