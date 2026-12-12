import type { ChapterSummary } from '@/types/domain';

export function buildYoutubeLink(url: string, seconds: number): string {
  const target = new URL(url);
  target.searchParams.set('t', `${Math.max(0, Math.floor(seconds))}s`);
  return target.href;
}

export function csvCell(value: string | number): string {
  const text = String(value);
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function chapterTotals(rows: readonly ChapterSummary[], correctMarks: number, wrongMarks: number) {
  const sum = { total: 0, attempted: 0, right: 0, wrong: 0, unattempted: 0 };
  for (const row of rows) {
    sum.total += row.total;
    sum.attempted += row.attempted;
    sum.right += row.right;
    sum.wrong += row.wrong;
    sum.unattempted += row.unattempted;
  }
  return {
    ...sum,
    netMarks: Number((sum.right * correctMarks - sum.wrong * wrongMarks).toFixed(2)),
    maxMarks: Number((sum.total * correctMarks).toFixed(2)),
    accuracy: sum.attempted ? (sum.right * 100) / sum.attempted : 0,
  };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
