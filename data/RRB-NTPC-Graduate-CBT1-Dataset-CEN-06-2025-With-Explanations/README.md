# Tagged RRB NTPC Graduate CBT-1 dataset
Recruitment notice: CEN 06/2025. Exam dates: March 2026. This ZIP covers every one of the 24 shifts in both English and Hindi.

- 48 test JSON files, 100 questions each, 4,800 section and chapter tags. A = Reasoning, B = Mathematics, C = General Awareness. The tags were assigned by question content and language-specific order, not copied by matching question numbers across languages.
- See `tagging-validation.json` for counts, proposed section and chapter mapping, any unusual mix, and flags concerning the supplied source.
- Answer indices and question ordering are unchanged. Some source-backed stem fragments and wrapped options were repaired, with evidence in `source-repairs.json`. Shift 1 Q96 image options were transcribed to remove the source's green answer cue.
- The 18 previously incomplete records are now repaired. See `question-completion-audit.json` for paper, language, number, source link, original and final answer index, and provenance. Former source defects are preserved in the historical notes, not in the current 18 student prompts.
- 378 linked images are supplied. Student images were rebuilt from the native PDF assets on white, without the highlighted answer-row background, and labeled using the four option rectangles. See `image-audit.md` and `asset-safety-audit.json`. Raw page extracts preserve the original source and answer markings. Do not publish the ZIP, raw extracts, or answer-key JSON to student-facing storage.
- The previous `validation.json` and `transcription-review.json` describe source parsing and the earlier 224 verifiable suffix corrections; `tagging-validation.json` describes this revision.
- Chapter slugs are descriptive content labels and not confirmed database records. Resolve the section and chapter IDs in OpenMockTest before importing. No database changes were made.
- The supplied PDF is the source for questions and its recorded answers. A completed taxonomy does not guarantee that the source has no defects. Blank explanations remain blank.

## OpenMockTest import preflight

The current application preflight validates all 48 papers, 4,800 questions, all four-option sets, source order and answer indices, and all 378 local image references. It found no missing or orphan image files. Every paper has a non-empty explanation for each question. This is structural validation, not independent certification that every source answer is correct; consult `explanation-coverage.json` and the repair notes for known ambiguities and source-key conflicts.

`validation.json` and `image-audit.md` contain historical image and explanation totals (416 images and 16 explanations) and do not describe the current files. The current directory contains 378 PNG files, all referenced by the papers.

English and Hindi papers are imported as separate tests. Their question order and answer keys are independent; do not pair their questions by question number or offer an in-test language switch. The app maps the source exam slug to its existing `rrb-ntpc` catalog entry while preserving each paper's source test slug.

The audit compared 2,400 same-position English/Hindi pairs and found different correct-option indices at 1,786 positions, plus section/chapter/image-tag mismatches. Those are not merged or reconciled by the importer. Source keys and order remain authoritative for each separate paper.

Run a local preflight with:

```powershell
npm run import:dry -- data/RRB-NTPC-Graduate-CBT1-Dataset-CEN-06-2025-With-Explanations
```

The importer does not upload images. Before a real import, apply the schema migration, upload the 378 PNGs to the configured public R2 base, and verify those remote objects. A real import is transactional; papers remain drafts unless `--publish` is supplied. New chapter rows use a title-cased version of the source slug in both name columns because the source supplies no verified Hindi taxonomy labels; existing chapter labels are preserved.

## Incomplete-question repair (latest revision)

18 records restored from corroborating same-shift question-paper reproductions; 0 explicitly labeled original practice replacements. All 18 have complete text, four choices and a bilingual worked solution across their separate language editions. 'Restored' means source cross-match, not independent certification by RRB. No other question records or the section counts were changed in this revision. No app import, production verification or database change was performed.

## Profit-and-loss option correction

March 27 Shift 2 Hindi Q97 and English Q96 have four text choices and a worked solution. Answer indices are unchanged. See q97-option-repair.json for evidence and the editorial order of two Hindi distractors. Explanation coverage for the previous duplicate-options revision was 36 of 4,800 records; see below for the latest.

## Latest explanation revision

4,800 of 4,800 records now include explanations; 0 remain blank. Read explanation-coverage.json for any ambiguous or inconsistent questions and supporting sources. Other question data, options, answer indices, images and scoring are unchanged. Not imported or published.
