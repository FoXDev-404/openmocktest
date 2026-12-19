# SSC GD Constable 2026 — OpenMockTest Dataset (`v4-FINAL`)

> **FOR AI CODING AGENTS (APPLY / IMPORT INSTRUCTIONS)**
> This archive is a **production-ready, manually audited, zero-defect dataset** for **OpenMockTest (`openmocktest.com`)**. Follow the step-by-step instructions below to inspect your repository's existing exam/PYQ importer and apply this dataset cleanly without breaking existing routes, schemas, or exams.

---

## 1. Quick Inventory

| Path | Contents | Count / Size |
| :--- | :--- | :--- |
| `manifest.json` | Master index: all 59 shifts, `is_full_80q` flags, durations, section metadata, and all 68 canonical chapters with EN + HI display names | 1 file |
| `papers/English/*.json` | English shift papers (`12` × 80-Q / 60 min + `47` × 60-Q / 45 min = `3,780` Qs) | 59 files |
| `papers/Hindi/*.json` | Hindi shift papers (`52` × 80-Q / 60 min + `7` × 60-Q / 45 min = `4,580` Qs) | 59 files |
| `images/<shift_slug>/*.webp` | Optimized WebP question figures (1-to-1 matched with `image_key` in both EN & HI JSONs) | 186 files (~2.88 MB) |
| `source-audits/` | `canonical_taxonomy_map.json` + `global_qa_audit.json` (reference/audit only — do not serve as tests) | 2 files |
| `manual-review/` | `manual_qa_all_10_groups_consolidated.json` (logs 83 applied fixes + 9 official SSC key discrepancies — reference only) | 1 file |

- **Total Questions**: `8,360` (`3,780` EN + `4,580` HI)
- **Exam Slug**: `ssc-gd-2026`
- **Marking Scheme**: `+2` correct, `-0.25` wrong (`marks_correct: 2`, `marks_wrong: 0.25`)
- **QA Status**: `0` nulls/empties on required fields, `0` broken/orphan images, `100%` EN/HI parity on Q1–Q60 (`correct_index`, `chapter_slug`, `difficulty`, `image_key`).

---

## 2. How to Apply This Dataset (Step-by-Step for the Agent)

### Step 1: Discover Existing Repo Conventions First
Before writing any code or copying files, inspect the target repository to locate:
1. Where exam shift JSON datasets live (e.g., `data/`, `content/`, `public/`, DB seed scripts, or Cloudflare D1/KV/R2 upload scripts).
2. Where question images are stored/served (e.g., `public/images/...`, Cloudflare R2 bucket, or CDN prefix mapped to `image_key`).
3. How existing exams (such as RRB NTPC, SSC CGL 2025, or SSC GD 2025) register:
   - `exam_slug` (`ssc-gd-2026`)
   - shift test routes (`test_slug`)
   - chapter PYQ pages (`chapter_slug` + bilingual labels)
   - `sitemap.ts`, `CatalogPages.tsx`, and `i18n.ts` entries.

### Step 2: Copy / Upload Images (`.webp`)
- Copy all `186` files from `images/<shift_slug>/<filename>.webp` preserving the exact relative path `<shift_slug>/<filename>.webp` so it resolves 1-to-1 with every question's `image_key` field.
- Example `image_key`:
  ```text
  ssc-gd-2026-04-27-shift-2/ssc-gd-2026-04-27-shift-2-q016.webp
  ```
- **Important**: All images are `.webp` (not `.png`). Ensure your image loader, static asset pipeline, or R2/CDN Content-Type sets `image/webp` and does **not** hardcode `.png`.

### Step 3: Import / Upsert Papers Using `manifest.json`
Read `manifest.json` as the single source of truth:
- Iterate over `manifest.shifts` (59 shifts, sorted chronologically).
- Each shift entry has `english` and `hindi` sub-objects pointing to `papers/English/...-en.json` and `papers/Hindi/...-hi.json`.
- **Upsert idempotently** by `test_slug` + language (or `external_id` per question, e.g., `ssc-gd-2026-04-27-shift-2-en-q016`) so re-running the import never creates duplicates.
- **Do NOT merge `en` and `hi` blindly if `total_questions` differs**:
  - In SSC GD, candidates attempt **either** Part-D English **or** Part-D Hindi.
  - All 59 shifts have **100% EN/HI parity on Q1–Q60** (Sections A, B, C).
  - For Q61–Q80 (Section D):
    - `12` English papers have `total_questions: 80`, `duration_minutes: 60`, `is_full_80q: true`, `part_d_variant: "english"`.
    - `47` English papers have `total_questions: 60`, `duration_minutes: 45`, `is_full_80q: false`, `part_d_variant: null`.
    - `52` Hindi papers have `total_questions: 80`, `duration_minutes: 60`, `is_full_80q: true`, `part_d_variant: "hindi"`.
    - `7` Hindi papers have `total_questions: 60`, `duration_minutes: 45`, `is_full_80q: false`, `part_d_variant: null`.
  - Respect each file's `total_questions` (`60` or `80`) and `duration_minutes` (`45` or `60`) in the test runner and catalog cards. Never pad missing Part-D questions or mix Hindi Part-D into English papers.

### Step 4: Register Bilingual Chapters & Exam Routes
- Use `manifest.chapters` (`68` canonical chapters) to register chapter-wise PYQ routes and display labels (`name_en` and `name_hi`) grouped by `section_code` (`A`, `B`, `C`, `D`) and `part_d_variant`.
- Note: `58` of these `68` `chapter_slug`s are identical to SSC GD 2025's canonical taxonomy, enabling cross-year chapter practice seamlessly.
- Update the exam catalog, navigation, and `sitemap.ts` (if statically/dynamically generated) to include `ssc-gd-2026`.

### Step 5: Rendering & Text Rules (Do Not Break)
- **No KaTeX/MathJax required**: Math is formatted in clean plain text + Unicode (`√`, `÷`, `×`, `−`, `°`, `²`, `³`).
- **Explanations**: Stored with `\n` line breaks in `en.explanation` / `hi.explanation` using a 3-part structure (`Core Concept`, `Step-by-Step Solution`, `Option Check`). Convert `\n` to `<br>` or `whitespace-pre-line` inside the collapsible `<details>`/`<summary>` solution accordion.
- **Official Answer Keys**: Never modify `correct_index` (0-indexed: `0=A, 1=B, 2=C, 3=D`). All `9` official SSC answer-key discrepancies are intentionally preserved verbatim and documented in `manual-review/manual_qa_all_10_groups_consolidated.json`.
- **Nullable Optional Fields**: `ur_cutoff_benchmark`, `yt_full_solution_url`, `fb_score_thread_url`, `tg_pdf_url`, `yt_short_url`, `yt_timestamp_sec`, `fb_doubt_url`, `image_key` (on text-only Qs), `part_d_variant` (on Q1–Q60), and the opposite language object (`hi: null` in EN files, `en: null` in HI files) are intentionally `null` — handle them safely.

---

## 3. Post-Apply Verification Checklist (Run Before Finishing)

After applying this dataset, verify all of the following and report results:
1. **Counts**: `59` EN papers (`3,780` Qs) + `59` HI papers (`4,580` Qs) = `8,360` questions loaded with zero import errors.
2. **Images**: All `186` `.webp` images resolve with HTTP `200` (`image/webp`) and zero broken `<img>` tags on figure questions (spot-check `ssc-gd-2026-04-27-shift-2` Q16).
3. **60-Q vs 80-Q Timer & UI**:
   - An `80-Q` paper (e.g., `ssc-gd-2026-04-27-shift-2` Hindi) shows `80` questions and `60 min`.
   - A `60-Q` paper (e.g., `ssc-gd-2026-04-27-shift-2` English) shows `60` questions and `45 min`.
4. **Chapters & Build**: All `68` chapters render with proper `name_en` / `name_hi`, and the project build (`npm run build` / typecheck) passes with zero errors.
