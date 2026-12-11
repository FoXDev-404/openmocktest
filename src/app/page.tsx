import Link from 'next/link';
import { EXAM_HUBS } from '@/config/exams';
import { examHubPath, ROUTES } from '@/config/routes';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-navy-950 text-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 ring-1 ring-white/20">
            <svg
              className="h-6 w-6 text-white"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
          </div>
          <span className="font-display text-2xl font-extrabold tracking-tight">
            OpenMockTest<span className="font-bold text-blue-400">.com</span>
          </span>
        </div>

        <h1 className="font-display mt-10 max-w-3xl text-3xl font-extrabold leading-tight sm:text-4xl">
          100% free CBT mock tests, shift-wise PYQs and chapter-wise analytics for Indian
          government exams.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300">
          Zero login. Zero OTP. Every full-length mock, subject drill, previous year paper and
          typing test works as a guest.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href={ROUTES.mockTests}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:bg-blue-500 active:scale-[0.98]"
          >
            Browse Mock Tests
          </Link>
          <Link
            href={ROUTES.previousYearQuestionPapers}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
          >
            Previous Year Papers
          </Link>
          <Link
            href={ROUTES.dailyQuiz}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
          >
            Daily Quiz
          </Link>
          <Link
            href={ROUTES.typingTool}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
          >
            Typing Tool
          </Link>
        </div>

        <section className="mt-14" aria-labelledby="exam-hubs-heading">
          <h2 id="exam-hubs-heading" className="font-display text-lg font-bold text-white">
            Exam hubs
          </h2>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {EXAM_HUBS.map((exam) => (
              <li key={exam.id}>
                <Link
                  href={examHubPath(exam.id)}
                  className="exam-card block rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition-colors hover:bg-slate-800"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${exam.badgeBg} text-sm font-extrabold text-white`}
                  >
                    {exam.monogram}
                  </span>
                  <span className="mt-3 block text-sm font-bold text-white">{exam.name}</span>
                  <span className="mt-1 block text-xs text-slate-400">{exam.subtitle}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
