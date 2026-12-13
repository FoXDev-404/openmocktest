const HINDI_MONTHS = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
] as const;

const STRUCTURED_LINE_START =
  /^(?:<(?:p|\/p|ul|ol|li|table|pre|div|br)\b|\([A-D0-9IVXivx]+\)|[IVX]{1,4}[.)]\s|[1-9]\d*[.)]\s|[a-d]\)\s|[•\-*]\s|(?:Statements?|Conclusions?|Assertion|Reason|Note|Instructions?|Directions?|Option|Step|कथन|निष्कर्ष|नोट|निर्देश)\s*[:\-–=]|=)/i;

const SENTENCE_OR_LIST_END = /[.?!:।=;]$/;

function normalizePlainSegment(text: string): string {
  // Collapse PDF-OCR doubled Devanagari dependent matras, virama, anusvara, visarga, or nukta.
  let out = text.replace(/([\u093E-\u094D\u0901-\u0903\u093C])\1+/gu, '$1');

  // Collapse PDF-OCR doubled consonants immediately after Reph when not followed by vowel/halant/nukta.
  out = out.replace(
    /\u0930\u094D([\u0915-\u0939])\1(?![\u093E-\u094D\u0901-\u0903\u093C])/gu,
    (match, consonant: string, offset: number, full: string) => {
      const windowText = full.slice(Math.max(0, offset - 3), offset + match.length);
      if (/(?:निर्मम|दुर्मम)$/.test(windowText)) return match;
      return `\u0930\u094D${consonant}`;
    },
  );

  // Clean confirmed accidental whole-word OCR duplicates in English & Hindi.
  out = out.replace(/\b(the|to|in|of|for|and|is|was|are|a|an)\s+\1\b/gi, '$1');
  out = out.replace(
    /(?<![\p{L}\p{M}-])(लागू|जाने|केवल|पर|कि|तथा|और)\s+\1(?![\p{L}\p{M}.-])/gu,
    '$1',
  );

  return out;
}

/**
 * Clean corrupted Devanagari matra doubles, corrupted Reph+CC doubles,
 * and accidental duplicate words without mutating HTML tags.
 */
export function cleanQuestionTypography(html: string): string {
  if (!html) return html;
  return html
    .split(/(<[^>]+>)/g)
    .map((part) => (part.startsWith('<') ? part : normalizePlainSegment(part)))
    .join('');
}

/**
 * Replace YYYY-MM-DD dates in Hindi titles with "D महीना YYYY".
 */
export function formatIsoDatesHi(text: string): string {
  if (!text) return text;
  return text.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (match, year, monthStr, dayStr) => {
    const month = Number(monthStr);
    const day = Number(dayStr);
    const monthName = HINDI_MONTHS[month - 1];
    if (!monthName || day < 1 || day > 31) return match;
    return `${day} ${monthName} ${year}`;
  });
}

function unwrapHyphenLineBreaks(html: string): string {
  return html.replace(
    /([\p{L}\p{N}])-[ \t]*(?:<br\s*\/?>|\r?\n)[ \t]*(?=[\p{L}])/gu,
    '$1-',
  );
}

function joinSingleLineBreaks(segment: string): string {
  const tokens = segment.split(/((?:<br\s*\/?>|\r?\n)+)/gi);
  if (tokens.length === 1) return segment;

  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i] ?? '';
    if (i % 2 === 0) {
      out += token;
      continue;
    }

    const breakCount = (token.match(/<br\s*\/?>|\r?\n/gi) ?? []).length;
    const prev = out.trimEnd();
    const next = (tokens[i + 1] ?? '').trimStart();

    if (
      breakCount === 1 &&
      prev.length > 0 &&
      next.length > 0 &&
      !SENTENCE_OR_LIST_END.test(prev) &&
      !STRUCTURED_LINE_START.test(next) &&
      !/[+\-×÷]$/.test(prev)
    ) {
      out = `${prev} `;
      tokens[i + 1] = next;
    } else {
      out += token;
    }
  }
  return out;
}

/**
 * Normalize typography, rejoin hyphen-wrapped words, and unwrap single
 * PDF-derived prose line breaks while preserving structured HTML blocks.
 */
export function reflowQuestionProse(html: string): string {
  const cleaned = cleanQuestionTypography(html);
  if (/<(?:table|pre|ol|ul|li)\b/i.test(cleaned)) return cleaned;
  const dehyphenated = unwrapHyphenLineBreaks(cleaned);
  if (/<p\b/i.test(dehyphenated)) return dehyphenated;
  return joinSingleLineBreaks(dehyphenated);
}
