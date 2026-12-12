# NTPC full manual practice review

- 48 papers, 100 questions per paper, 4,800 language records. Each ledger entry records the answer reasoning or the source and any correction. 
- 1,632 records had text, choices, explanations, answer keys or image references updated in this pass; 0 answer indexes changed relative to the Full-Practice draft. Pure source labeling is not included in these counts. See the exact change audit.
- Matched English/Hindi versions may use one underlying solution; the question wording, ordered options, key, and explanation were checked separately in both languages.
- Source defects, reconstructed text and same-topic replacements are documented. This is a practice edition, not a verbatim official answer key or guarantee of error-free content.
- Optional difficulty tags, cutoff benchmarks, discussion/video links and hosted PDF URLs are not required for scoring and may still be blank. No values were invented.
- Import only JSON under `papers/`. Images are under `images/`. Score +1 correct, −1/3 wrong (keep scores in thirds internally). The project and live database were not changed.

## Prior practice edition
# NTPC practice revision
**4,800 scored records across 48 papers; every paper has 100 questions.** EN/HI are separate versions. This is an editorial practice edition, not an official answer key and not an exact reproduction.

## What changed
- 60 English/Hindi records edited (30 question pairs). 16 answer indexes changed. Other edits fix wording, dates, numerical values, or incomplete/incorrect option text. See `practice-corrections.json` for exact before/after fields and references.
- Examples: glacial erosion gives a U-shaped valley; the ministers' oath is Article 164(3); the HCF/LCM problem has minimum 186, not 222. The frequency table gives mean 8.458, population variance 1.207 and population SD 1.098 (three decimals).
- Unchanged questions keep their external IDs, numbering and relative order. Four original questions (eight EN/HI records) were replaced at the same positions with independently checked, same-topic practice questions. Replacements have a new external ID and a source label of “OpenMockTest original practice question (not PYQ)”. The original excluded records remain in the audit only, not in the 100-question scoring files. No timing or negative-marking rate changed.

## Why four original questions were replaced
- 2026-03-16 16 Mar 2026 — 12:45 PM (Shift-2), original Q56: The paper omits the AQI date or reporting window, ranked city list and methodology. No uniquely supported ranking for the intended comparison.
- 2026-03-17 17 Mar 2026 — 9:00 AM (Shift-1), original Q39: A placement clue is missing. Exhaustive enumeration yields 1, 2, 4 or 5 boxes above C; multiple listed options are valid.
- 2026-03-17 17 Mar 2026 — 12:45 PM (Shift-2), original Q84: IMD August 2025 data contradict the marked list. A valid source-based list or the intended date and geographic units are missing.
- 2026-03-19 19 Mar 2026 — 12:45 PM (Shift-2), original Q100: Image-linked geometry question is ambiguous: it does not specify how 30 cm maps to vertical versus slant height. Its keyed volume assumes a vertical height of 30 cm.

Some family-tree questions assume conventional shared parents/nuclear-family relationships, as the explanations note. The review fixed the issues identified in the prior audit; it does not certify every original fact or identify a replacement official answer key.

## Import checklist (not done)
- Keep the original ZIP for source reference. Import only JSON under `papers/`; `practice-corrections.json` contains excluded original records and their replacements and is not an import input.
- Do not silently round the 1/3 penalty to 0.33. With +1 for correct, store score in thirds (3 × correct − wrong) and round only for display.
- Map exam/test slugs and section IDs; retain each language’s own option order and start the Hindi paper in Hindi. Serve image assets and check visibility on mobile.
- Optional difficulty labels, video/timestamp fields and doubt links were not supplied for any scored record. Paper-level video, discussion, source-PDF URL and cutoff fields were not supplied either. The original PDFs and image files are separate source artifacts; the paper-level PDF URL field is not needed to render a test. No links, cutoffs or difficulty ratings were invented. No database, repository or deployment was changed.

## Replacement validation
- AQI: [CPCB National AQI](https://www.cpcb.nic.in/displaypdf.php?id=bWFudWFsLW1vbml0b3JpbmcvQVFJX05BTVBfUmVwX1NlcHQyMDE3LnBkZg%3D%3D#page=2).
- Rainfall: [IMD rainfall categories](https://api.imd.gov.in/public/api_reference.html).
- Box arrangement: checked all 5,040 orders; exactly one fits.
- Cone: recalculated with exact fractions and similar cones; result 2288/3 cm³, rounding to 763 cm³.
