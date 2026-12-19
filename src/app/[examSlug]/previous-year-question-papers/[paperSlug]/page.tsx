import { notFound, permanentRedirect } from 'next/navigation';
import { EXAM_HUBS } from '@/config/exams';
import {
  parseSscCglPaperSlug,
  parseSscGdPaperSlug,
  pyqPaperPath,
  sscCglPyqAttemptPath,
  sscGdPyqAttemptPath,
} from '@/config/routes';
import { datasetSlug } from '@/lib/validators/dataset';

export default async function LegacyExamPyqPaperRedirectPage({
  params,
  searchParams,
}: {
  params: Promise<{ examSlug: string; paperSlug: string }>;
  searchParams?: Promise<{ lang?: string | string[]; start?: string | string[] }>;
}) {
  const { examSlug, paperSlug } = await params;
  const parsedExam = datasetSlug.safeParse(examSlug);
  const parsedPaper = datasetSlug.safeParse(paperSlug);
  if (!parsedExam.success || !parsedPaper.success) notFound();
  if (
    parsedExam.data !== 'rrb-ntpc' &&
    !EXAM_HUBS.some((hub) => hub.id === parsedExam.data)
  ) {
    notFound();
  }
  if (parsedExam.data === 'ssc-cgl') {
    const paper = parseSscCglPaperSlug(parsedPaper.data);
    const query = await searchParams;
    if (paper && query?.start === '1') {
      const lang = query.lang === 'en' || query.lang === 'hi' ? query.lang : paper.lang;
      permanentRedirect(sscCglPyqAttemptPath(paper.baseSlug, lang ?? undefined, true));
    }
  }
  if (parsedExam.data === 'ssc-gd') {
    const paper = parseSscGdPaperSlug(parsedPaper.data);
    const query = await searchParams;
    if (paper && query?.start === '1') {
      const lang = query.lang === 'en' || query.lang === 'hi' ? query.lang : paper.lang;
      permanentRedirect(sscGdPyqAttemptPath(paper.baseSlug, lang ?? undefined, true));
    }
  }
  permanentRedirect(pyqPaperPath(parsedExam.data, parsedPaper.data));
}
