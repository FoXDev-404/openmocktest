# NTPC question quality review · 14 December 2026

Three records need editorial review across two underlying issues. All source questions and keys remain unchanged. The [review queue](OPENMOCKTEST_QUESTION_ISSUES.json) contains each issue ID, route, file, original text, options, zero-based key, explanation and proposed action.

## Manual review queue

All three findings are P1 and **BLOCKED** on source adjudication or translation. Reproduce by running the checker below and inspecting the indicated record in its original file.

| RRB NTPC Undergraduate CBT-1, 19 August 2025 | Source question ID | Finding and action |
| --- | --- | --- |
| Shift 2 English Q17 | `rrb-ntpc-undergraduate-2025-08-19-shift-2-en-q017` | Ambiguous. The key credits D alone. B also works for an allowed digit pair. Check the original wording and adjudication. |
| Shift 2 Hindi Q16 | `rrb-ntpc-undergraduate-2025-08-19-shift-2-hi-q016` | Same ambiguity. The key credits C alone. A also works. Review both versions together. |
| Shift 3 Hindi Q76 | `rrb-ntpc-undergraduate-2025-08-19-shift-3-hi-q076` | The history question on English education and nationalism and all four options are English. Only the explanation is Hindi. Obtain a reviewed Hindi translation with unchanged answer order. |

The divisibility questions ask for a *possible* relation in N65M04. With N = 5 and M = 0, 565004 equals 11 × 51364. This satisfies both M + N = 5 and M − N = −5. Single-answer grading can therefore penalize a defensible choice. The supplied explanations also acknowledge the ambiguity. No official ruling was established.

## Coverage and reproducibility

From the repository root with Node 24, run `node data/scripts/audit-ntpc.mjs`. The run exited 0 and reproduced the three queued records. A change to the queue fails comparison. After checking any differences, use `--write` to refresh the JSON. A successful comparison means the queue is current.

- Scanned 48 Graduate and 114 Undergraduate JSON files, 16,200 language records across 81 shifts. Checked file and shift consistency, counterpart presence, ID uniqueness, order, counts, grading settings, classification format, nonempty content, distinct choices, answer bounds, repeated questions within papers, selected text anomalies and Hindi script. All 12 referenced image files matched their public copies byte for byte.
- Compared 2,066 unique numeric option sets paired across languages within shifts. All keyed values agreed. Matching choices are a heuristic. Source order differs between versions, as the two divisibility records demonstrate.
- Independently recomputed 32 English questions using exact integer divisibility and third-proportional identities. Each had one matching option, equal to the stored key. For example, UG 7 August 2025 Shift 1 EN Q1 gives 56² ÷ 16 = 196. Graduate 16 March 2026 Shift 1 Q1 separately gives −9 − 4 − 28 = −41 in both languages.
- Coverage is local. Neither official key reconciliation nor exhaustive review of translations, explanations, missing unreferenced diagrams, passages, chapter meaning or mathematical notation was performed. No database, deployment or student data was touched.
