# Dataset JSON, version 1

Each file contains `schema_version: 1`, an `exam_slug`, a `chapters` array, a `test` object, and a `questions` array. The exam must already exist in the database. Use separate files and test slugs for papers with independent question or option order.

- List the sections under `test.sections`. Each section sets its code, subject, bilingual names and topics, and question count. If a section has `variants`, supply the declared count for each variant. Each attempt uses one variant.
- Give every question a stable `external_id` and a section and chapter defined in the file. Supply four English options, in order, and use a zero-based `correct_index` from 0 through 3. Hindi text and four Hindi options are required together when supplied, and both are required for sections with subject `hindi`.
- Optional passage and explanation fields accept English and Hindi rich text. Empty explanations stay empty. The importer keeps the formatting allowed by `AGENTS.md`. Images use an HTTPS URL on the configured R2 host. Use `source: null` for original practice material.
- `marks_wrong` is the positive magnitude of the penalty. The current database supports exact values with up to two decimal places, such as `0.25`. A repeating value such as `1/3` requires a schema change before import.

```bash
npm run import:dry -- ./data/datasets/ssc-gd-full-set-1.json
npm run import -- /path/to/dataset.json
npm run import -- /path/to/dataset.json --publish
```

The dry run validates and sanitizes the file without opening a database connection. The included SSC GD file is a test fixture with 25 stored records and 20 questions per attempt.

A real import uses `DATABASE_URL` from the environment or `.env.local`. It upserts chapters and questions and replaces the paper’s ordered question list in one transaction. Questions and papers begin as drafts. `--publish` publishes them and is required when adding draft questions to a published paper. Later imports preserve existing publication status. The CLI requests cache revalidation after commit when `NEXT_PUBLIC_SITE_URL` and `ADMIN_IMPORT_SECRET` are set.
