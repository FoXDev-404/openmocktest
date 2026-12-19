# QA audit follow-up

The 15–17 December audit folder is a historical record. Its original issue register predates the fixes in the build log and still shows all 30 findings as open. This review uses the current source, fresh local checks, and the dated release evidence. The reports, logs, traces, screenshots, and one-off scripts remain available under the local `qa-audit/` directory.

## Closed or mitigated

| Finding | Current disposition |
| --- | --- |
| OMT-001 · Worker availability | Static cache interception, prerendered paper and chapter routes, and the raw paper KV response were shipped on 16 December. Later recorded sweeps reported zero 5xx responses. Dynamic-route capacity still depends on the Worker CPU budget. |
| OMT-003, OMT-004 · Question corrections | Fixed the ambiguous distractor in Shift 2 English Q17 and Hindi Q16, and translated Shift 3 Hindi Q76 against its English counterpart. The three answer indices and question IDs are preserved. The audit finds one possible keyed choice in each divisibility item and zero tracked question findings across 16,200 NTPC records. |
| OMT-005 · Provenance | NTPC shift pages disclose the practice edition. Paper previews, CBT questions, and result review display the recorded adapted, reconstructed, or original practice label. Older cached payloads remain readable and gain per-question labels after a paper refresh. |
| OMT-006 · Cross-shift repeats | The current corpus contains 19 exact same-language groups without diagrams. All groups agree on the keyed answer. `npm run audit:ntpc -- --repeats` prints the cross-references. The records belong to distinct source shifts and remain in their original positions. |
| OMT-007, OMT-017, OMT-018 · SEO and content | The local production sitemap contains 142 pages with titles at most 60 characters and descriptions at most 160. The eight audited routes include page and breadcrumb JSON-LD. Daily Quiz, Typing Tool, and About now include practical guidance. |
| OMT-027 · Text hygiene | The NTPC importer removes zero-width spaces, stray BOMs and joiners inside ASCII identifiers. It preserves Devanagari joiners and non-joiners for conjunct rendering. Escaped comparison signs and ampersands render as their visible characters while native markup remains constrained to the import allow-list. |
| OMT-008 · Search labels | Header search buttons derive their names from their visible labels. The keyboard shortcut is exposed separately. |
| OMT-009, OMT-019, OMT-020 · Accessibility | Corrected the audited contrast and heading issues. The navigation, footer, and breadcrumb links checked in Chromium met the 24 px minimum. Axe checks covered seven routes in desktop light, mobile light, and desktop dark modes. The final desktop result retest cleared the remaining contrast finding. |
| OMT-010 · Skip navigation | The first Tab reveals a link that focuses the current main landmark. The link follows the page language and respects existing target IDs. |
| OMT-011 · Chapter search label | The result search has a persistent English or Hindi accessible name. |
| OMT-012 · CBT 2 inventory copy | The graduate catalog subtitle identifies CBT 1 practice papers. |
| OMT-014 · Quiz schedule | The recorded schedule covers through 24 January 2027. The read-only schedule command can check the next seven IST dates and exits nonzero when any is missing. Running it periodically and refilling the live schedule are operational work. |
| OMT-015 · Empty mock lists | Empty full-mock listings use conditional noindex. Published lists are eligible for indexing. Timed CBT routes use noindex under the repo rule. |
| OMT-016 · Legacy NTPC shift link | Shift-shaped URLs under the legacy mock path redirect to the canonical PYQ attempt. Valid language and direct-start parameters are preserved. |
| OMT-021 · Quiz progress | The progress dots expose a localized progressbar with the number of answered questions. |
| OMT-022 · Submit dialog navigation | Tab and Shift+Tab wrap between enabled actions. Escape closes the dialog and restores focus to the opener. |
| OMT-023 · Paper pattern scrolling | Both NTPC tracks and SSC CGL expose a named, keyboard-focusable pattern table region. |
| OMT-024 · Contact CLS | The complete form renders on the first paint and an invisible client component reads prefill parameters. Seven local Chromium runs per scenario found p75 CLS of 0.0068 desktop and 0.0091 mobile for the plain URL, and 0.0249 desktop and 0.0091 mobile for a prefilled URL. |
| OMT-025 · Quiz delivery | The public quiz GET uses date-keyed KV caching and now returns source-specific server timing. The original warm-latency target still needs a KV-backed measurement during a later rollout. |
| OMT-028 · EN/HI pairing | The editions retain independent paper order and language-specific IDs. Quiz preview exports both source IDs and complete candidate content for review, and apply checks the same plan under the transaction lock. Position and chapter matching are candidate filters. |
| OMT-029 · Social image size | The same 1200 × 630 PNG is now 76,595 bytes. Its URL is unchanged. |
| OMT-030 · Narrow result labels | Chapter names in the result ranking cards wrap on 320–375 px screens. |
| V-01 through V-07 · Visual verification | The 16 December follow-up and production recheck documented closure of all seven findings. The approved visual references added in Step 14 cover the separate homepage and runner changes. |

## Open items and verification limits

| Finding | Remaining work |
| --- | --- |
| OMT-002 · Custom domain | A read-only check returned a directory listing from both the apex and www. The Worker origin returned the app. **Deferred per owner decision:** DNS migration from Truehost to Cloudflare, Worker custom-domain binding, zone WAF/Cache Rules, and apex OAuth cutover remain deferred; the app stays on `*.workers.dev` for now. |
| OMT-013, OMT-026 · Platform errors and CSP | The app has a branded error surface and response headers. Worker-generated resource errors and changes to the script policy remain deployment work. |

The temporary OpenCode permission for the earlier push has been restored to the committed `deny` value. The follow-up leaves production data, deployment, and DNS untouched.
