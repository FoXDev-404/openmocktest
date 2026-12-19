# NTPC question quality review · 14 December 2026

**Production rollout complete (19 December 2026).** The three findings below were corrected in commit `765cf81` (plus invisible-character normalization in `f901782` across 19 Graduate / 18 Undergraduate papers). The divisibility question now has one valid listed answer in both languages, and the Hindi history question has a translated stem and options. Question IDs, positions and answer indices are preserved. The [current review queue](OPENMOCKTEST_QUESTION_ISSUES.json) is empty. Imported live into Supabase (`post-import-audit.json`: 3/3 `765cf81` fixes live, `ug-2025-08-20-shift-1-hi-q043` ASCII-adjacent joiners `false`) and refreshed in `PUBLIC_PAPERS` KV via the 280-key bulk put (`162` NTPC + `118` SSC GD) + single `/api/admin/revalidate/` call (Worker `17b93699-a6f8-4107-99a3-f4cde6b82a12`).

## Manual review queue

The original review recorded three P1 findings across two issues.

| RRB NTPC Undergraduate CBT-1, 19 August 2025 | Source question ID | Finding and action |
| --- | --- | --- |
| Shift 2 English Q17 | `rrb-ntpc-undergraduate-2025-08-19-shift-2-en-q017` | Ambiguous. The key credits D alone. B also works for an allowed digit pair. Check the original wording and adjudication. |
| Shift 2 Hindi Q16 | `rrb-ntpc-undergraduate-2025-08-19-shift-2-hi-q016` | Same ambiguity. The key credits C alone. A also works. Review both versions together. |
| Shift 3 Hindi Q76 | `rrb-ntpc-undergraduate-2025-08-19-shift-3-hi-q076` | The history question on English education and nationalism and all four options are English. Only the explanation is Hindi. Obtain a reviewed Hindi translation with unchanged answer order. |

The divisibility questions ask for a *possible* relation in N65M04. With N = 5 and M = 0, 565004 equals 11 × 51364. This satisfies both M + N = 5 and M − N = −5. Single-answer grading can therefore penalize a defensible choice. The supplied explanations also acknowledge the ambiguity. No official ruling was established.

## Coverage and reproducibility

From the repository root with Node 24, run `npm run audit:ntpc`. A change to the queue fails comparison. After checking any differences, use `npm run audit:ntpc -- --write` to refresh the JSON. Pass `--repeats` to list current same-language cross-shift matches.

- Scanned 48 Graduate and 114 Undergraduate JSON files, 16,200 language records across 81 shifts. Checked file and shift consistency, counterpart presence, ID uniqueness, order, counts, grading settings, classification format, nonempty content, distinct choices, answer bounds, repeated questions within papers, selected text anomalies and Hindi script. All 12 referenced image files matched their public copies byte for byte.
- Compared 2,066 unique numeric option sets paired across languages within shifts. All keyed values agreed. Matching choices are a heuristic. Source order differs between versions, as the two divisibility records demonstrate.
- Independently recomputed 32 English questions using exact integer divisibility and third-proportional identities. Each had one matching option, equal to the stored key. For example, UG 7 August 2025 Shift 1 EN Q1 gives 56² ÷ 16 = 196. Graduate 16 March 2026 Shift 1 Q1 separately gives −9 − 4 − 28 = −41 in both languages.
- Coverage is local. Neither official key reconciliation nor exhaustive review of translations, explanations, missing unreferenced diagrams, passages, chapter meaning or mathematical notation was performed. No database, deployment or student data was touched.
