import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CbtPageClient } from '@/components/cbt/CbtPageClient';
import { EXAM_HUBS } from '@/config/exams';
import { mockTestPath, ntpcTrackPyqAttemptPath, testPath } from '@/config/routes';
import { buildPageMetadata } from '@/config/site';
import { formatMarkNumber } from '@/lib/cbt';
import { detectNtpcTrackFromSlug, parseNtpcShiftSlug } from '@/lib/ntpc-slugs';
import { datasetSlug } from '@/lib/validators/dataset';
import { loadPublishedTestRouteInfo } from '@/server/papers';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ examSlug: string; setSlug: string }>;
}): Promise<Metadata> {
  const { examSlug, setSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedSet = datasetSlug.safeParse(setSlug);
  if (!parsedExam.success || !parsedSet.success) {
    return { title: 'CBT Mock Test', robots: { index: false, follow: false } };
  }
  if (parsedExam.data === 'rrb-ntpc') {
    return { title: 'RRB NTPC Mock Test', robots: { index: false, follow: false } };
  }
  const hub = EXAM_HUBS.find((item) => item.id === parsedExam.data);
  const path = mockTestPath(parsedExam.data, parsedSet.data);
  const testSlug = `${parsedExam.data}-${parsedSet.data}`;
  const info = await loadPublishedTestRouteInfo(testSlug);
  const lang = info?.language ?? (parsedSet.data.endsWith('-hi') ? 'hi' : 'en');
  const title = info
    ? lang === 'hi'
      ? info.titleHi
      : info.titleEn
    : `${hub?.name ?? parsedExam.data.toUpperCase()} Mock Test`;
  const durationMin = info ? Math.max(1, Math.round(info.durationSec / 60)) : 90;
  const description = info
    ? lang === 'hi'
      ? `${title}: ${info.totalQuestions} प्रश्न, ${durationMin} मिनट, +${formatMarkNumber(Number(info.marksCorrect))} / -${formatMarkNumber(Number(info.marksWrong))} अंकन। बिना लॉगिन मुफ्त CBT अभ्यास।`
      : `${title}: ${info.totalQuestions} questions, ${durationMin} minutes, +${formatMarkNumber(Number(info.marksCorrect))} / -${formatMarkNumber(Number(info.marksWrong))} marking. Free zero-OTP CBT practice.`
    : `Attempt ${title} free in our zero-OTP CBT exam interface.`;

  return buildPageMetadata({ title, description, path, noindex: true });
}

export default async function MockTestCbtPage({
  params,
  searchParams,
}: {
  params: Promise<{ examSlug: string; setSlug: string }>;
  searchParams?: Promise<{ lang?: string | string[]; start?: string | string[] }>;
}) {
  const { examSlug, setSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedSet = datasetSlug.safeParse(setSlug);
  if (!parsedExam.success || !parsedSet.success) notFound();
  if (parsedExam.data === 'rrb-ntpc') {
    const shift = parseNtpcShiftSlug(parsedSet.data);
    if (shift) {
      const query = await searchParams;
      const lang = query?.lang === 'en' || query?.lang === 'hi' ? query.lang : shift.lang;
      permanentRedirect(ntpcTrackPyqAttemptPath(
        shift.track ?? detectNtpcTrackFromSlug(parsedSet.data),
        shift.canonicalBaseSlug,
        lang ?? undefined,
        query?.start === '1',
      ));
    }
    permanentRedirect(mockTestPath('rrb-ntpc', parsedSet.data));
  }
  if (!EXAM_HUBS.some((hub) => hub.id === parsedExam.data)) notFound();

  const testSlug = `${parsedExam.data}-${parsedSet.data}`;
  const info = await loadPublishedTestRouteInfo(testSlug);
  if (info && info.kind !== 'full' && info.kind !== 'subject') {
    permanentRedirect(testPath(info));
  }
  const initialLang = info?.language ?? (parsedSet.data.endsWith('-hi') ? 'hi' : 'en');

  return (
    <>
      {initialLang === 'hi' && <script>{`document.documentElement.lang='hi';`}</script>}
      <CbtPageClient examSlug={parsedExam.data} testSlug={testSlug} initialLang={initialLang} />
    </>
  );
}
