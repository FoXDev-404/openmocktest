# Native image asset verification

> Historical audit for an earlier dataset revision. The current papers reference 378 PNG files, and the current `images` directory contains exactly those 378 files. The 416-file figures and visual checks below are not current-revision verification; see `README.md` for the latest local preflight.

Rebuilt all 416 image files (1,171 tiles, of which 766 belong to option rectangles) from the PDFs' actual embedded image and transparency masks on white. PDF crop renders are not used as image content. A per-tile slot assignment uses the four original card option rectangles; every JSON "[See image: option X]" placeholder points to a matching native tile. This deliberately corrects pre-existing composite-label shifts.

Verification: all transforms axis-aligned and upright; PNG canvas widths differ by at most one pixel; no tile width or height changes exceeding one pixel; inspected all 13 mechanically flagged assets side by side. Grayscale dark-foreground overlap vs PDF crops had median 0.9105, minimum 0.7783 (small parentheses). Resampling and 1-pixel crop differences explain the eight sub-.82 observations; all shown side-by-side retained the data or symbols. Original correct-option tint RGB(236,250,241), allowing ±1 per channel and at least 11 pixels, occurred in 155 original assets and zero rebuilt assets.

There were five duplicate-tile warnings. Four are deliberate reuse of fractional tokens across otherwise reordered options, verified visually, on Mar 22 shift 1 EN/HI Q100 and Mar 25 shift 1 EN Q99 / HI Q100. Mar 27 shift 2 HI Q97 has genuinely duplicate A and B fraction choices (100/6 percent), confirmed in the original PDF; retained rather than inventing a distinction. The keyed answer D (24 percent loss) is unaffected. The rebuild does not repair pre-existing missing stems in the source PDFs, verify all answers semantically, or make any database change.

Supporting machine-level audits: all_tags/native-audit-1-6.json, all_tags/native-audit-7-12.json, all_tags/native-audit-13-18.json, all_tags/native-audit-19-24.json.
