import type { Lang, MockTestKind } from '@/types/domain';

export type BookmarkQuestion = {
  id: string;
  textEn: string | null;
  textHi: string | null;
  passageEn: string | null;
  passageHi: string | null;
  optionsEn: string[] | null;
  optionsHi: string[] | null;
  imageUrl: string | null;
};

export type BookmarkPaper = {
  qNo: number;
  subjectCode: string;
  subjectNameEn: string;
  subjectNameHi: string;
  testSlug: string;
  testTitleEn: string;
  testTitleHi: string;
};

export type ClientBookmark = {
  question_id: string;
  note: string | null;
  question: BookmarkQuestion | null;
  paper: BookmarkPaper | null;
};

export type BookmarkRowLike = {
  question_id: string;
  note: string | null;
  question: { textEn: string | null; textHi: string | null } | null;
  paper: BookmarkPaper | null;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
};

function decodeEntity(match: string, entity: string): string {
  if (entity.startsWith('#')) {
    const hex = entity[1] === 'x' || entity[1] === 'X';
    const code = hex ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
    if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return match;
    return String.fromCodePoint(code);
  }
  return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
}

export function plainPreview(html: string | null | undefined): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|li|div)>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity)
    .replace(/\s+/g, ' ')
    .trim();
}

export function bookmarkQuestionHtml(
  row: Pick<BookmarkRowLike, 'question'>,
  lang: Lang,
): string | null {
  const question = row.question;
  if (!question) return null;
  if (lang === 'hi' && question.textHi) return question.textHi;
  return question.textEn ?? question.textHi ?? null;
}

export function bookmarkSubjectKey(row: Pick<BookmarkRowLike, 'paper'>): string | null {
  if (!row.paper) return null;
  return `${row.paper.subjectCode}:${row.paper.subjectNameEn}`;
}

export function bookmarkSubjectLabel(row: Pick<BookmarkRowLike, 'paper'>, lang: Lang): string | null {
  if (!row.paper) return null;
  const label = lang === 'hi' ? row.paper.subjectNameHi || row.paper.subjectNameEn : row.paper.subjectNameEn || row.paper.subjectNameHi;
  return label || null;
}

export function bookmarkTestTitle(row: Pick<BookmarkRowLike, 'paper'>, lang: Lang): string | null {
  if (!row.paper) return null;
  const title = lang === 'hi' ? row.paper.testTitleHi || row.paper.testTitleEn : row.paper.testTitleEn || row.paper.testTitleHi;
  return title || null;
}

export type BookmarkFilters = { query: string; subject: string; test: string };

export function filterBookmarks<T extends BookmarkRowLike>(
  rows: readonly T[],
  filters: BookmarkFilters,
  lang: Lang,
): T[] {
  const query = filters.query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filters.subject !== 'all' && bookmarkSubjectKey(row) !== filters.subject) return false;
    if (filters.test !== 'all' && row.paper?.testSlug !== filters.test) return false;
    if (!query) return true;
    const haystack = [
      plainPreview(bookmarkQuestionHtml(row, lang)),
      row.note ?? '',
      bookmarkSubjectLabel(row, lang) ?? '',
      bookmarkTestTitle(row, lang) ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

export type BookmarkFilterOption = { key: string; label: string };

export function bookmarkFilterOptions<T extends BookmarkRowLike>(
  rows: readonly T[],
  lang: Lang,
): { subjects: BookmarkFilterOption[]; tests: BookmarkFilterOption[] } {
  const subjects = new Map<string, string>();
  const tests = new Map<string, string>();
  for (const row of rows) {
    if (!row.paper) continue;
    const subjectKey = bookmarkSubjectKey(row);
    const subjectLabel = bookmarkSubjectLabel(row, lang);
    if (subjectKey && subjectLabel && !subjects.has(subjectKey)) subjects.set(subjectKey, subjectLabel);
    const testTitle = bookmarkTestTitle(row, lang);
    if (testTitle && !tests.has(row.paper.testSlug)) tests.set(row.paper.testSlug, testTitle);
  }
  const toOptions = (map: Map<string, string>): BookmarkFilterOption[] =>
    [...map.entries()]
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => a.label.localeCompare(b.label) || a.key.localeCompare(b.key));
  return { subjects: toOptions(subjects), tests: toOptions(tests) };
}

export type BookmarkPage<T> = {
  page: number;
  pageCount: number;
  items: T[];
  from: number;
  to: number;
  total: number;
};

export function paginateBookmarks<T>(rows: readonly T[], page: number, pageSize = 5): BookmarkPage<T> {
  const total = rows.length;
  if (total === 0) {
    return { page: 1, pageCount: 1, items: [], from: 0, to: 0, total: 0 };
  }
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const requested = Number.isFinite(page) ? Math.trunc(page) : 1;
  const safePage = Math.min(Math.max(requested, 1), pageCount);
  const start = (safePage - 1) * pageSize;
  const items = rows.slice(start, start + pageSize);
  return { page: safePage, pageCount, items, from: start + 1, to: start + items.length, total };
}

export type BookmarkPaperLinkLike = {
  questionId: string;
  kind: MockTestKind;
  testSlug: string;
  position: number;
  sectionCode: string;
  sectionNameEn: string;
  sectionNameHi: string;
  testTitleEn: string;
  testTitleHi: string;
};

const PAPER_KIND_PRIORITY: Record<MockTestKind, number> = {
  full: 0,
  pyq_shift: 1,
  subject: 2,
  pyq_subject: 3,
  pyq_chapter: 4,
};

export function pickBookmarkPapers<T extends BookmarkPaperLinkLike>(
  links: readonly T[],
): Map<string, T> {
  const picked = new Map<string, T>();
  for (const link of links) {
    const current = picked.get(link.questionId);
    if (!current) {
      picked.set(link.questionId, link);
      continue;
    }
    const rank = PAPER_KIND_PRIORITY[link.kind];
    const currentRank = PAPER_KIND_PRIORITY[current.kind];
    if (rank < currentRank || (rank === currentRank && link.testSlug < current.testSlug)) {
      picked.set(link.questionId, link);
    }
  }
  return picked;
}
