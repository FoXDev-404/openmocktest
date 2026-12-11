import type { OptionIndex } from '@/types/domain';
import { ROUTES } from '@/config/routes';

export type HomeFaq = {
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
      'Yes. After submitting any mock test, you can download a clean 1-click PNG scorecard to track progress or share with study partners, and every exam hub includes shift-wise previous year question papers.',
  },
];

export type DailyQuizQuestion = {
  tag: string;
  text: string;
  options: readonly string[];
  correctIndex: OptionIndex;
  explanation: string;
};

/**
 * Bridge content for the home rapid-quiz widget until `GET /api/daily-quiz`
 * lands in Step 6. The widget is replaced by the API-backed version then.
 */
export const DAILY_QUIZ_QUESTIONS: readonly DailyQuizQuestion[] = [
  {
    tag: 'General Awareness',
    text: 'Which river is widely known as "Dakshin Ganga" (Ganga of the South) in India?',
    options: ['Krishna', 'Godavari', 'Kaveri', 'Narmada'],
    correctIndex: 1,
    explanation:
      'The Godavari is the longest river in Peninsular India (1,465 km) and is traditionally called Dakshin Ganga.',
  },
  {
    tag: 'Reasoning',
    text: 'In a certain code language, "MOCK" is written as "NPDL". How will "EXAM" be written in the same code?',
    options: ['FYBN', 'FXBN', 'FZBN', 'FYCM'],
    correctIndex: 0,
    explanation:
      'Each letter moves forward by +1 in the English alphabet: E→F, X→Y, A→B, M→N (FYBN).',
  },
  {
    tag: 'Quantitative Aptitude',
    text: 'A train 180 meters long passes a stationary electric pole in 9 seconds. What is its speed in km/h?',
    options: ['60 km/h', '64 km/h', '72 km/h', '80 km/h'],
    correctIndex: 2,
    explanation: 'Speed = 180 ÷ 9 = 20 m/s. Converting to km/h: 20 × (18/5) = 72 km/h.',
  },
];

export const TYPING_PASSAGE =
  'Consistent daily practice with timed computer-based tests builds both speed and accuracy for competitive government examinations. Reviewing chapter-wise errors after every full mock helps aspirants eliminate negative marking and clear cutoffs with confidence.';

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
    name: 'Sunday All-India Mock — SSC GD Set 1',
    url: '/ssc-gd/mock-test/full-practice-set-1/',
    categoryLabel: 'Live Weekly Test',
    subtitle: '80 Qs • 60 Mins • Free All-India Rank',
    keywords: 'sunday all india mock ssc gd set 1 live',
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
    subtitle: '10-Question Morning Revision Drill',
    keywords: 'daily quiz current affairs gk morning',
  },
];
