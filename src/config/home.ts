import { ROUTES, ntpcTrackPyqAttemptPath } from '@/config/routes';

export type HomeFaq = {
  lang?: 'hi' | 'en';
  question: string;
  answer: string;
};

export const HOME_FAQS: readonly HomeFaq[] = [
  {
    question: '1. Are all mock tests completely free with no hidden paywall?',
    answer:
      'Yes. Every full-length mock test, sectional drill, previous year paper, and typing speed test on OpenMockTest.com is 100% free to attempt and review without subscriptions or locked answers.',
  },
  {
    question: '2. Do I need to create an account or verify an OTP?',
    answer:
      'No account, mobile number, or OTP verification is required. Simply choose your target exam and start practicing immediately with zero spam calls or popups.',
  },
  {
    question: '3. Does the test interface match the actual SSC and Railway CBT exam?',
    answer:
      'Yes. Our test engine replicates the real TCS-style computer-based test layout, including color-coded question palettes, mark-for-review controls, live countdown timers, and accurate negative marking.',
  },
  {
    question: '4. How is my chapter-wise accuracy calculated?',
    answer:
      'Every question is tagged to its exact syllabus chapter. As soon as you submit a mock test, we calculate your subject scores, chapter-wise accuracy percentage, and time spent so you immediately see which weak chapters need revision.',
  },
  {
    question: '5. Can I download my scorecard or access previous year papers?',
    answer:
      'Yes. After submitting any test, you can download a clean 1-click PNG scorecard to track progress or share with study partners. RRB NTPC shift-wise PYQs and chapter drills are live today, with SSC, Police, and Banking hubs rolling out next.',
  },
];

export type HomeTool = {
  name: string;
  url: string;
  categoryLabel: string;
  subtitle: string;
  keywords: string;
};

/** Extra command-palette entries that are not exam hubs. */
export const HOME_TOOLS: readonly HomeTool[] = [
  {
    name: 'Featured Live PYQ — RRB NTPC Graduate CBT-1 (16 Mar Shift 1)',
    url: ntpcTrackPyqAttemptPath('graduate', 'cbt-1-16-march-2026-shift-1', 'en'),
    categoryLabel: 'Live Paper',
    subtitle: '100 Qs • 90 Mins • Free CBT Interface',
    keywords: 'featured live pyq rrb ntpc shift 1 mock cbt',
  },
  {
    name: 'Free Exam Typing Speed Test',
    url: ROUTES.typingTool,
    categoryLabel: 'Tool',
    subtitle: 'SSC CHSL, CGL & RRB NTPC Live WPM Portal',
    keywords: 'typing speed test wpm accuracy skill test',
  },
  {
    name: 'Daily Current Affairs Quiz',
    url: ROUTES.dailyQuiz,
    categoryLabel: 'Tool',
    subtitle: '3-Question Rapid Quiz',
    keywords: 'daily quiz current affairs gk morning',
  },
  {
    name: 'Revision Notebook (Wrong Questions & Bookmarks)',
    url: ROUTES.revision,
    categoryLabel: 'Study',
    subtitle: 'Review Mistakes, Marked Qs & Spaced Repetition',
    keywords: 'revision notebook wrong mistakes bookmarks weak chapters spaced repetition',
  },
  {
    name: 'RRB NTPC Graduate Hub (CEN 06/2025)',
    url: ROUTES.rrbNtpcGraduate,
    categoryLabel: 'Exam Hub',
    subtitle: 'Shift-Wise PYQs, Exam Pattern, Syllabus & Mock Series',
    keywords: 'rrb ntpc graduate cen 06/2025 cbt 1 cbt 2 pyq mock test syllabus',
  },
  {
    name: 'RRB NTPC Undergraduate Hub (CEN 06/2024)',
    url: ROUTES.rrbNtpcUndergraduate,
    categoryLabel: 'Exam Hub',
    subtitle: '10+2 Level Shift-Wise PYQs, Pattern & Syllabus',
    keywords: 'rrb ntpc undergraduate cen 06/2024 12th level pyq mock test syllabus',
  },
];
