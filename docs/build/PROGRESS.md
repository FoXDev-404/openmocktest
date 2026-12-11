# Progress

| Step | Status | Notes |
|---|---|---|
| 1 Bootstrap + tokens | done | Next 15.5.29, Tailwind 3.4.17, OpenNext 1.20.20. Bundled Worker: 3983.66 KiB total / 823.30 KiB gzip. i18n seeded with 132 EN/HI keys from `design/result.html` (spec said 114; mockup is authoritative). |
| 1B Fidelity tooling | todo | |
| 2 Schema | todo | |
| 3 Dataset importer | todo | |
| 4 Grading engine | todo | |
| 5 Auth + middleware | todo | |
| 6 API routes | todo | |
| 7 CBT page | todo | |
| 8 Result: core | todo | |
| 9 Result: analysis | todo | |
| 10 Dashboard | todo | |
| 11 Hub, lists, SEO, legal | todo | |
| 12 Home + tool pages | todo | |
| 13 Tests + deploy docs | todo | |

## Decisions

- The spec's four mockups are canonical in `design/`. The second home upload was kept as
  `design/home-weekly-alt.html` for reference only; it is not part of parity/visual tests.
- `design/home.html` is `openmocktest_com_free_government_exam_mock_tests.html`, as required by
  `FEATURE_PARITY.md` section 0.

## Known issues

- The root `/` page is a temporary shell until Step 12 ports `design/home.html`.
