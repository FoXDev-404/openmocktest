import { topWeakest } from '@/lib/grading';
import { formatMarkNumber } from '@/lib/cbt';
import { chapterTotals } from '@/lib/result-analysis';
import { t, practiceTargetCopy } from '@/lib/i18n';
import { practiceTarget } from '@/lib/practice-target';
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
  const examLabel = hi ? test.examNameHi : test.examNameEn;
  const rawTitle = hi ? test.titleHi : test.titleEn;
  const titleStartsWithExam =
    rawTitle.toLowerCase().startsWith(examLabel.toLowerCase()) ||
    rawTitle.toLowerCase().startsWith(test.examNameEn.toLowerCase()) ||
    (hi && rawTitle.startsWith('आरआरबी एनटीपीसी'));
  const title = titleStartsWithExam ? rawTitle : `${examLabel} — ${rawTitle}`;
  const rows = stats.chapters;
  const category = catVal || 'UR';
  const totalMarks = stats.totalMarks > 0 ? stats.totalMarks : test.totalMarks;
  const { target, configured, margin } = practiceTarget({
    score: stats.score, cutoff: stats.cutoff, totalMarks,
  }, category);
  const copy = practiceTargetCopy[lang];
  const marksTotalLabel = formatMarkNumber(totalMarks);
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
  // 100% Free CBT Pill
  ctx.fillStyle = '#10B981';
  roundRect(ctx, W - 380, 44, 324, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#0F2544';
  ctx.font = `800 21px ${font}`;
  const modePill =
    test.language === 'hi'
      ? '100% FREE HINDI CBT'
      : test.language === 'en'
        ? '100% FREE ENGLISH CBT'
        : '100% FREE BILINGUAL CBT';
  ctx.fillText(modePill, W - 354, 76);
  // Exam Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `800 36px ${font}`;
  ctx.fillText(title, 56, 152, 960);
  // Student Meta Line (Optional Name / State / Category)
  const metaParts = [];
  if (nameVal) metaParts.push(nameVal);
  if (stateVal) metaParts.push(stateVal);
  if (catVal) metaParts.push(catVal);
  const metaStr = metaParts.length > 0 ? metaParts.join('  •  ') : copy.scorecard;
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
  // Score Left — measure dynamic width so /totalMarks never collides with negative or 3-digit scores
  ctx.fillStyle = '#475569';
  ctx.font = `700 22px ${font}`;
  ctx.fillText(hi ? 'कुल अंक' : 'TOTAL SCORE', 96, 344);
  const scoreText = stats.score.toFixed(2);
  ctx.fillStyle = '#0F2544';
  ctx.font = `800 76px ${font}`;
  const scoreWidth = ctx.measureText(scoreText).width;
  const maxScoreWidth = 295;
  ctx.fillText(scoreText, 96, 430, maxScoreWidth);
  const totalX = 96 + Math.min(scoreWidth, maxScoreWidth) + 14;
  ctx.fillStyle = '#64748B';
  ctx.font = `700 34px ${font}`;
  ctx.fillText(`/ ${marksTotalLabel}`, totalX, 430, Math.max(80, 520 - totalX));

  ctx.fillStyle = margin >= 0 ? '#059669' : '#B45309';
  ctx.font = `700 22px ${font}`;
  const targetPrefix = configured ? `${category} ${copy.label}` : copy.fallback;
  ctx.fillText(`${targetPrefix} · ${formatMarkNumber(target)} / ${marksTotalLabel}`, 96, 474, 420);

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
  ctx.fillStyle = '#047857';
  ctx.fillText(`✓ ${t(lang, 'lblRight')}: ${stats.correct}`, 790, 366);
  ctx.fillStyle = '#BE123C';
  ctx.fillText(`✗ ${t(lang, 'lblWrong')}: ${stats.wrong}`, 790, 408);
  ctx.fillStyle = '#475569';
  ctx.fillText(`– ${t(lang, 'lblSkipped')}: ${stats.unattempted}`, 790, 450);
  // Section-Wise Progress Bars (adapts height if >4 sections)
  ctx.fillStyle = '#0F2544';
  ctx.font = `800 26px ${font}`;
  ctx.fillText(hi ? 'भाग के अनुसार अंक' : 'SECTION-WISE SCORE BREAKDOWN', 56, 558);
  const secLabels = [...new Set(rows.map((r) => r.sectionCode))];
  const visibleSections = secLabels.slice(0, 5);
  const rowStep = visibleSections.length > 4 ? 50 : 64;
  visibleSections.forEach((s, i) => {
    const sStats = chapterTotals(
      rows.filter((r) => r.sectionCode === s),
      test.marksCorrect,
      test.marksWrong,
    );
    const section = sections.find((row) => row.code === s);
    const y = 592 + i * rowStep;
    ctx.fillStyle = '#334155';
    ctx.font = `700 22px ${font}`;
    ctx.textAlign = 'left';
    ctx.fillText((hi ? section?.nameHi : section?.nameEn) ?? partLabel(lang, s), 56, y + 18, 640);
    ctx.fillStyle = '#0F2544';
    ctx.font = `800 22px ${font}`;
    ctx.textAlign = 'right';
    ctx.fillText(
      `${sStats.netMarks.toFixed(2)} / ${sStats.maxMarks}  (${sStats.accuracy.toFixed(0)}%)`,
      W - 56,
      y + 18,
      300,
    );
    ctx.textAlign = 'left';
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
  const weakLine =
    weak2.length > 0
      ? weak2
          .map(
            (r, i) =>
              `${i + 1}. ${hi ? r.nameHi : r.nameEn} (✗ ${r.wrong}${r.unattempted > 0 ? `, – ${r.unattempted}` : ''})`,
          )
          .join('   •   ')
      : hi
        ? 'कमज़ोर अध्याय देखने के लिए और प्रश्न हल करें'
        : 'Attempt more questions to unlock priority revision chapters';
  ctx.fillText(weakLine, 84, 940, 908);
  // Centered Footer CTA Banner
  ctx.fillStyle = '#0F2544';
  ctx.fillRect(0, 988, W, 92);
  ctx.fillStyle = '#F59E0B';
  ctx.font = `800 26px ${font}`;
  ctx.textAlign = 'center';
  ctx.fillText('OpenMockTest.com' + examHubPath(test.examSlug, test.slug), W / 2, 1044, W - 80);
  ctx.textAlign = 'left';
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
