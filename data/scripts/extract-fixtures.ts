import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const FIXTURE_DIR = path.join(ROOT, 'tests', 'fixtures');

function readDesign(file: string): string {
  return fs.readFileSync(path.join(ROOT, 'design', file), 'utf8');
}

function skipString(source: string, start: number): number {
  const quote = source[start];
  if (quote !== "'" && quote !== '"' && quote !== '`') {
    throw new Error(`Expected a string at offset ${start}`);
  }
  let index = start + 1;
  while (index < source.length) {
    const char = source[index];
    if (char === '\\') {
      index += 2;
      continue;
    }
    if (char === quote) return index + 1;
    index += 1;
  }
  throw new Error(`Unterminated ${quote} string at offset ${start}`);
}

/** Slice a top-level `const NAME = <literal>` using bracket/string awareness. */
function extractLiteral(source: string, name: string): string {
  const marker = `const ${name} =`;
  const markerIndex = source.indexOf(marker);
  if (markerIndex === -1) throw new Error(`Could not find const ${name}`);

  let index = markerIndex + marker.length;
  while (/\s/.test(source[index] ?? '')) index += 1;
  const start = index;
  const first = source[index];

  if (first === "'" || first === '"' || first === '`') {
    return source.slice(start, skipString(source, start));
  }
  if (first !== '[' && first !== '{') {
    const newline = source.indexOf('\n', index);
    const line = source.slice(index, newline === -1 ? undefined : newline);
    const expression = (line.split('//')[0] ?? '').replace(/;\s*$/, '').trim();
    if (!expression) throw new Error(`const ${name} has an empty expression`);
    return expression;
  }

  let depth = 0;
  while (index < source.length) {
    const char = source[index];
    if (char === "'" || char === '"' || char === '`') {
      index = skipString(source, index);
      continue;
    }
    if (char === '/' && source[index + 1] === '/') {
      const newline = source.indexOf('\n', index);
      if (newline === -1) break;
      index = newline + 1;
      continue;
    }
    if (char === '/' && source[index + 1] === '*') {
      const close = source.indexOf('*/', index + 2);
      if (close === -1) break;
      index = close + 2;
      continue;
    }
    if (char === '[' || char === '{') depth += 1;
    if (char === ']' || char === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
    index += 1;
  }

  throw new Error(`Unterminated literal for const ${name}`);
}

function evaluateLiteral(literal: string): unknown {
  // The mockups are trusted, local, read-only inputs.
  return new Function(`return (${literal});`)() as unknown;
}

function extract<T>(source: string, name: string): T {
  return evaluateLiteral(extractLiteral(source, name)) as T;
}

function decodeEntities(value: string): string {
  const named: Record<string, string> = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&nbsp;': ' ',
    '&mdash;': '-',
    '&rarr;': '->',
  };
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&[a-z#0-9]+;/gi, (entity) => named[entity.toLowerCase()] ?? entity);
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractFaqs(html: string): Array<{ question: string; answer: string }> {
  const start = html.indexOf('id="faqAccordion"');
  const end = html.indexOf('</section>', start);
  if (start === -1 || end === -1) throw new Error('FAQ accordion not found');

  const block = html.slice(start, end);
  const questions = [
    ...block.matchAll(
      /<button[^>]*class="[^"]*faq-trigger[^"]*"[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/g,
    ),
  ].map((match) => stripTags(match[1] ?? ''));
  const answers = [
    ...block.matchAll(/<div class="faq-content">[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/g),
  ].map((match) => stripTags(match[1] ?? ''));

  if (questions.length === 0 || questions.length !== answers.length) {
    throw new Error(`FAQ parse mismatch: ${questions.length} questions, ${answers.length} answers`);
  }

  return questions.map((question, index) => ({
    question,
    answer: answers[index] ?? '',
  }));
}

function writeFixture(name: string, data: unknown): void {
  fs.mkdirSync(FIXTURE_DIR, { recursive: true });
  fs.writeFileSync(path.join(FIXTURE_DIR, name), `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  const bytes = fs.statSync(path.join(FIXTURE_DIR, name)).size;
  console.log(`wrote tests/fixtures/${name} (${bytes} bytes)`);
}

const home = readDesign('home.html');
writeFixture('home.json', {
  heroQuestions: extract<unknown>(home, 'HERO_QUESTIONS'),
  dailyQuestions: extract<unknown>(home, 'DAILY_QUESTIONS'),
  typingPassage: extract<string>(home, 'TYPING_PASSAGE'),
  examHubs: extract<unknown>(home, 'EXAM_HUBS'),
  faq: extractFaqs(home),
});

const attempt = readDesign('attempt-cbt.html');
writeFixture('attempt.json', {
  chapters: extract<unknown>(attempt, 'CHAPTER_BLUEPRINT'),
  questions: extract<unknown>(attempt, 'CBT_QUESTIONS'),
  faqs: extract<unknown>(attempt, 'FAQS'),
});

const result = readDesign('result.html');
const profiles = extract<Record<string, unknown>>(result, 'PROFILES');
writeFixture('result.json', {
  chapters: extract<unknown>(result, 'CHAPTER_BLUEPRINT'),
  profiles: { balanced: profiles.balanced },
  sampleQuestions: extract<unknown>(result, 'SAMPLE_QUESTIONS'),
});
