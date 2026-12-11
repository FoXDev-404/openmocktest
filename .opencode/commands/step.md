---
description: Run build step N of OpenMockTest (usage: /step 3, /step 1B)
---
Execute build step $ARGUMENTS.

1. Read docs/build/PROGRESS.md and ONLY the section "STEP $ARGUMENTS" in docs/build/BUILD_STEPS.md. Do not read other steps.
2. If the step ports a mockup, also read the matching page section in docs/build/FEATURE_PARITY.md and open the mockup file named in the step.
3. Check prerequisites against PROGRESS.md. If any are not done, stop and tell me.
4. Post a short plan: files to create/change, and any decision you need from me.
5. If the step is marked [PLAN FIRST], stop and wait for my approval. Otherwise implement.
6. Run the step's verification commands exactly as written. After 3 failed fix attempts, stop and report.
7. For UI steps: run `npm run parity` and `npm run visual`, save screenshots to design/diffs/, list remaining differences.
8. Update PROGRESS.md and DEVIATIONS.md, commit, and reply in the format defined in AGENTS.md.
