import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { testPath } from '../../src/config/routes.ts';
import { isDeepStrictEqual } from 'node:util';

const issues = [];
const ids = new Set();
const papers = new Set();
const groups = new Map();
const repeats = new Map();
let solved = 0, images = 0, matched = 0, records = 0;
const clean = value => String(value ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/\s+/gu, ' ').trim();
const equivalentText = value => clean(value)
  .replace(/&(amp|lt|gt);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>' })[name])
  .replace(/[\u200b\u200c\u200d\ufeff]/gu, '');
const files = globSync('data/RRB-NTPC-*/papers/*/*.json').sort();
if (!files.length) throw Error('Run at repository root with NTPC papers installed');

function possibleDivisibilityChoices(choices) {
  const relations = new Map([
    ['M = N', (m, n) => m === n],
    ['M + N', (m, n, value) => m + n === value],
    ['M - N', (m, n, value) => m - n === value],
  ]);
  const candidates = choices.map((choice) => {
    if (choice === 'M = N') return relations.get(choice);
    const match = /^(M [+-] N) = (-?\d+)$/.exec(choice);
    const compare = match && relations.get(match[1]);
    return compare ? (m, n) => compare(m, n, Number(match[2])) : null;
  });
  if (candidates.some((match) => !match)) return null;
  const possible = new Set();
  for (let n = 1; n <= 9; n++) {
    for (let m = 0; m <= 9; m++) {
      if (Number(`${n}65${m}04`) % 11 !== 0) continue;
      for (const [index, match] of candidates.entries()) {
        if (match(m, n)) possible.add(index);
      }
    }
  }
  return [...possible];
}

for (const path of files) {
  const file = path.replaceAll('\\', '/');
  const paper = JSON.parse(readFileSync(file, 'utf8'));
  const slug = basename(file, '.json');
  const lang = slug.slice(-2);
  const shift = slug.match(/(\d{4}-\d{2}-\d{2})-shift-(\d+)-(en|hi)$/);
  const seen = new Set();
  function flag(q, category, evidence, action = 'Compare with original source before correcting.', confidence = 'high') {
    const body = q?.[lang];
    issues.push({
      id: 'DATA-' + (q?.external_id ?? slug) + '-' + category.replaceAll(' ', '-'),
      severity: 'P1', route: testPath({ examSlug: 'rrb-ntpc', kind: 'pyq_shift', slug }),
      exam: paper.exam_slug, paper: paper.title_en, date: paper.exam_shift_date, shift: paper.exam_shift_label,
      language: lang, number: q?.question_no ?? null, questionId: q?.external_id ?? null, file,
      question: body?.question ?? null, options: body?.options ?? null, index: q?.correct_index ?? null,
      answer: body?.options?.[q?.correct_index] ?? null, proposedAnswer: null, explanation: body?.explanation ?? null,
      category, evidence, confidence, action, status: 'BLOCKED', cause: 'Source JSON requires editorial review.',
      fix: 'Queued for review. Content and grading unchanged.', reproduce: 'npm run audit:ntpc'
    });
  }
  if (!shift || shift[1] !== paper.exam_shift_date || !paper.exam_shift_label?.includes('Shift-' + shift[2])
      || paper.test_slug !== slug || papers.has(slug) || (lang === 'hi') !== file.includes('/Hindi/')
      || paper.total_questions !== 100 || paper.questions?.length !== 100 || paper.marks_correct !== 1
      || Math.abs(Number(paper.marks_wrong) - 1/3) > 1e-6 || !paper.marks_wrong)
    flag(null, 'Missing data', 'Check file name, unique slug, shift, date, language, 100 rows and +1/-⅓ scheme.');
  papers.add(slug);
  for (const [i, q] of (paper.questions ?? []).entries()) {
    records++;
    const body = q[lang];
    const stem = clean(body?.question);
    const choices = Array.isArray(body?.options) ? body.options.map(clean) : [];
    const problems = [];
    if (!q.external_id || ids.has(q.external_id)) problems.push('missing or repeated ID');
    ids.add(q.external_id);
    if (q.question_no !== i+1) problems.push('number out of sequence');
    if (q.exam_date !== paper.exam_shift_date || !q.shift_label || !paper.exam_shift_label.includes(q.shift_label))
      problems.push('date or shift differs from paper');
    if (!q.section_code || !/^[a-z0-9-]+$/.test(q.chapter_slug ?? '')) problems.push('invalid classification format');
    if (!stem || !clean(body?.explanation)) problems.push('missing stem or explanation');
    if (choices.length !== 4 || choices.includes('') || new Set(choices).size !== 4) problems.push('expected four distinct choices');
    if (!Number.isInteger(q.correct_index) || !choices[q.correct_index]) problems.push('invalid answer index');
    const key = JSON.stringify([stem, [...choices].sort(), q.image_key]);
    if (seen.has(key)) problems.push('repeated question within paper');
    seen.add(key);
    if (stem && choices.length === 4 && !q.image_key) {
      const repeatKey = JSON.stringify([lang, equivalentText(stem), choices.map(equivalentText).sort()]);
      if (!repeats.has(repeatKey)) repeats.set(repeatKey, []);
      repeats.get(repeatKey).push({
        id: q.external_id,
        slug,
        answer: equivalentText(choices[q.correct_index]),
        flag: () => flag(q, 'Conflicting repeat', 'The same stem and option set recur with a different keyed answer.'),
      });
    }
    if (q.image_key) {
      images++;
      const src = join(file.split('/papers/')[0], q.image_key);
      const dst = join('public', q.image_key);
      if (!existsSync(src) || !existsSync(dst) || !readFileSync(src).equals(readFileSync(dst)))
        problems.push('missing or mismatched source and public image');
    }
    if (problems.length) flag(q, 'Missing data', problems.join(', '));
    if (/�|\[image\]|\$\$|\\frac\{/.test(JSON.stringify(body))) flag(q, 'Formatting issue', 'Check replacement characters, image markers or unrendered math.');
    if (lang === 'hi' && /[a-z]{5}/i.test(stem) && !/[अ-ह]/.test(stem))
      flag(q, 'Translation issue', 'Expected Hindi. The Hindi stem contains English words without Devanagari.', 'Verify and translate stem and options.');
    if (stem.includes('N65M04')) {
      solved++;
      const possible = possibleDivisibilityChoices(choices);
      if (!possible) flag(q, 'Unverified key', 'An option could not be evaluated as a relation between digit variables.');
      else if (possible.length !== 1 || possible[0] !== q.correct_index)
        flag(q, 'Ambiguous', `Expected the key alone to hold for at least one multiple of 11. Matching options: ${JSON.stringify(possible.map((index) => choices[index]))}`);
    }

    // Compare only unique numeric sets within a shift. The source randomizes question and option order.
    if (choices.length === 4 && choices.every(c => /^-?[\d.,]+$/.test(c))) {
      const group = slug.slice(0,-3) + JSON.stringify([...choices].sort());
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push({ lang, value: choices[q.correct_index], report: peer => flag(q, 'Suspected incorrect', 'Numeric choice set agrees but key value differs from ' + peer, undefined, 'low'), id: q.external_id });
    }
    const third = stem.match(/third proportional of (\d+) and (\d+)/i);
    const divides = stem.match(/^Which of the following numbers divides (\d+)\?$/);
    if ((third || divides) && choices.length === 4 && choices.every(c => /^\d+$/.test(c))) {
      solved++;
      const valid = choices.filter(c => third ? BigInt(c)*BigInt(third[1]) === BigInt(third[2])**2n
        : BigInt(c) !== 0n && BigInt(divides[1]) % BigInt(c) === 0n);
      if (valid.length !== 1 || valid[0] !== choices[q.correct_index])
        flag(q, 'Suspected incorrect', 'Expected the key alone to satisfy the arithmetic. Matching values ' + JSON.stringify(valid));
    }
  }
}
for (const slug of papers) {
  if (!papers.has(slug.slice(0,-2) + (slug.endsWith('hi') ? 'en' : 'hi'))) throw Error('Missing language counterpart for ' + slug);
}
for (const group of groups.values()) {
  if (group.length !== 2 || group[0].lang === group[1].lang) continue;
  matched++;
  if (group[0].value !== group[1].value) group[0].report(group[1].id);
}
const output = 'OPENMOCKTEST_QUESTION_ISSUES.json';
const crossShiftRepeats = [...repeats.values()].filter((group) => new Set(group.map((item) => item.slug)).size > 1);
for (const group of crossShiftRepeats) {
  if (new Set(group.map((item) => item.answer)).size > 1) group[0].flag();
}
if (process.argv.includes('--repeats')) {
  for (const group of crossShiftRepeats) process.stdout.write(group.map((item) => item.id).join(' / ') + '\n');
}
if (process.argv.includes('--write')) writeFileSync(output, JSON.stringify(issues, null, 2) + '\n');
process.stdout.write(JSON.stringify({ papers: papers.size, records, images, matched, solved, crossShiftRepeats: crossShiftRepeats.length, issues: issues.length }) + '\n');
if (!isDeepStrictEqual(JSON.parse(readFileSync(output, 'utf8')), issues)) throw Error('Review changed findings and regenerate with --write');

