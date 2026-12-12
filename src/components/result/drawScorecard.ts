import { topWeakest } from '@/lib/grading';
import { chapterTotals } from '@/lib/result-analysis';
import { t } from '@/lib/i18n';
import { examHubPath } from '@/config/routes';
import { partLabel, type AnalysisProps } from './ChapterTable';

export async function drawScorecard(
  canvas: HTMLCanvasElement,
  { test, result: stats, sections, lang }: AnalysisProps,
  nameVal: string,
  stateVal: string,
  catVal: string,
) {
  const font = getComputedStyle(document.body).fontFamily;
  await document.fonts.load('700 24px ' + font, 'परीक्षा ' + nameVal);
  await document.fonts.ready;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const W = 1080,
    H = 1080;
  const hi = lang === 'hi';
  const title = hi ? test.examNameHi + ' — ' + test.titleHi : test.examNameEn + ' — ' + test.titleEn;
  const rows = stats.chapters;
  const threshold = stats.cutoff?.[catVal || 'UR'];
  // Background
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, W, H);
  // Deep Navy Header
  ctx.fillStyle = '#0F2544';
  ctx.fillRect(0, 0, W, 245);
  // Saffron Accent Bar
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(0, 245, W, 10);
  // Brand Logo Text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 44px ${font}`;
  ctx.fillText('OpenMockTest.com', 56, 86);
  // 100% Free Bilingual Pill
  ctx.fillStyle = '#10B981';
  roundRect(ctx, W - 380, 44, 324, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#0F2544';
  ctx.font = `800 21px ${font}`;
  ctx.fillText('100% FREE BILINGUAL CBT', W - 354, 76);
  // Exam Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 36px ${font}`;
  ctx.fillText(title, 56, 152, 960);
  // Student Meta Line (Optional Name / State / Category)
  const metaParts = [];
  if (nameVal) metaParts.push(nameVal);
  if (stateVal) metaParts.push(stateVal);
  if (catVal) metaParts.push(catVal);
  const metaStr = metaParts.length > 0 ? metaParts.join('  •  ') : 'Official Scorecard & Performance Summary';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `600 24px ${font}`;
  ctx.fillText(metaStr, 56, 202, 960);
  // Main Score Hero Card
  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, 56, 290, 968, 215, 24);
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Score Left
  ctx.fillStyle = '#64748B';
  ctx.font = `700 22px ${font}`;
  ctx.fillText(hi ? 'कुल अंक' : 'TOTAL SCORE', 96, 344);
  ctx.fillStyle = '#0F2544';
  ctx.font = `800 76px ${font}`;
  ctx.fillText(`${stats.score.toFixed(2)}`, 96, 430);
  ctx.fillStyle = '#94A3B8';
  ctx.font = `700 34px ${font}`;
  ctx.fillText('/ ' + stats.totalMarks, 360, 430);
  if (threshold !== undefined) {
    ctx.fillStyle = stats.score >= threshold ? '#059669' : '#D97706';
    ctx.font = `700 22px ${font}`;
    ctx.fillText((hi ? 'लक्ष्य: ' : 'Target: ') + threshold + ' / ' + stats.totalMarks, 96, 474, 420);
  }
  // Accuracy & Attempt Pills Right
  ctx.fillStyle = '#EFF6FF';
  roundRect(ctx, 540, 322, 205, 150, 18);
  ctx.fill();
  ctx.fillStyle = '#1D4ED8';
  ctx.font = `700 20px ${font}`;
  ctx.fillText(t(lang, 'thAccuracy').toUpperCase(), 570, 362);
  ctx.font = `800 46px ${font}`;
  ctx.fillText(`${stats.accuracy.toFixed(1)}%`, 570, 422);
  ctx.fillStyle = '#475569';
  ctx.font = `600 18px ${font}`;
  ctx.fillText(
    `${stats.attempted}/${stats.attempted + stats.unattempted} ${t(lang, 'thAttempted')}`,
    570,
    454,
  );
  // Right / Wrong / Skipped Box
  ctx.fillStyle = '#F8FAFC';
  roundRect(ctx, 765, 322, 224, 150, 18);
  ctx.fill();
  ctx.font = `800 24px ${font}`;
  ctx.fillStyle = '#059669';
  ctx.fillText(`✓ ${t(lang, 'lblRight')}: ${stats.correct}`, 790, 366);
  ctx.fillStyle = '#E11D48';
  ctx.fillText(`✗ ${t(lang, 'lblWrong')}: ${stats.wrong}`, 790, 408);
  ctx.fillStyle = '#64748B';
  ctx.fillText(`– ${t(lang, 'lblSkipped')}: ${stats.unattempted}`, 790, 450);
  // 4 Section-Wise Progress Bars
  ctx.fillStyle = '#0F2544';
  ctx.font = `800 26px ${font}`;
  ctx.fillText(hi ? 'भाग के अनुसार अंक' : 'SECTION-WISE SCORE BREAKDOWN', 56, 558);
  const secLabels = [...new Set(rows.map((r) => r.sectionCode))];
  secLabels.forEach((s, i) => {
    const sStats = chapterTotals(
      rows.filter((r) => r.sectionCode === s),
      test.marksCorrect,
      test.marksWrong,
    );
    const section = sections.find((row) => row.code === s);
    const y = 592 + i * 64;
    ctx.fillStyle = '#334155';
    ctx.font = `700 22px ${font}`;
    ctx.fillText((hi ? section?.nameHi : section?.nameEn) ?? partLabel(lang, s), 56, y + 18, 700);
    ctx.fillStyle = '#0F2544';
    ctx.font = `800 22px ${font}`;
    ctx.fillText(
      `${sStats.netMarks.toFixed(2)} / ${sStats.maxMarks}  (${sStats.accuracy.toFixed(0)}%)`,
      790,
      y + 18,
    );
    // Track
    ctx.fillStyle = '#E2E8F0';
    roundRect(ctx, 56, y + 28, 968, 18, 9);
    ctx.fill();
    // Fill
    const pct = Math.max(0, Math.min(100, (sStats.netMarks / (sStats.maxMarks || 1)) * 100));
    ctx.fillStyle = pct >= 75 ? '#10B981' : pct >= 50 ? '#1D4ED8' : '#F59E0B';
    roundRect(ctx, 56, y + 28, (968 * pct) / 100, 18, Math.min(9, (968 * pct) / 200));
    ctx.fill();
  });
  // Top 2 Priority Revision Chapters
  const weak2 = topWeakest(rows, 2);
  ctx.fillStyle = '#FFF1F2';
  roundRect(ctx, 56, 868, 968, 92, 16);
  ctx.fill();
  ctx.strokeStyle = '#FECDD3';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#BE123C';
  ctx.font = `800 20px ${font}`;
  ctx.fillText(hi ? 'दोहराने के लिए प्राथमिक अध्याय' : 'TOP PRIORITY REVISION CHAPTERS', 84, 904);
  ctx.fillStyle = '#0F2544';
  ctx.font = `700 22px ${font}`;
  ctx.fillText(
    weak2.map((r, i) => i + 1 + '. ' + (hi ? r.nameHi : r.nameEn) + ' (✗ ' + r.wrong + ')').join('   •   '),
    84,
    940,
    908,
  );
  // Footer CTA Banner
  ctx.fillStyle = '#0F2544';
  ctx.fillRect(0, 988, W, 92);
  ctx.fillStyle = '#F59E0B';
  ctx.font = `800 26px ${font}`;
  ctx.fillText('OpenMockTest.com' + examHubPath(test.examSlug), 168, 1044);
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
