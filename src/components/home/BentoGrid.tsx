export function BentoGrid() {
  return (
    <section className="py-16 sm:py-20 bg-white border-y border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">
            Exam-Day CBT Practice
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-tight">
            Real CBT Practice &amp; Chapter Reports
          </h2>
          <p className="text-slate-600 mt-2.5 text-sm sm:text-base">
            Engineered to mirror exam-hall pressure while giving you transparent analytics right after
            submission.
          </p>
        </div>

        {/* Asymmetric Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Bento Card 1 (Large): Real TCS-Style CBT Experience */}
          <div className="lg:col-span-7 rounded-3xl bg-navy-950 text-white p-6 sm:p-8 border border-slate-800 relative overflow-hidden flex flex-col justify-between">
            <div className="absolute top-0 right-0 w-72 h-72 bg-blue-600/15 rounded-full blur-3xl pointer-events-none"></div>

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/25 text-blue-300 text-xs font-semibold mb-4">
                Exam-Hall Simulation
              </div>
              <h3 className="font-display font-bold text-2xl text-white">Real TCS-Style CBT Experience</h3>
              <p className="text-slate-300 text-sm mt-2 max-w-lg">
                Practice with the exact question palette, mark-for-review controls, live countdown timer,
                and sectional negative marking you face on exam day.
              </p>
            </div>

            {/* Visual Mini CBT Palette UI */}
            <div className="relative z-10 mt-6 rounded-2xl bg-slate-900/90 border border-slate-700/80 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-slate-800 text-xs">
                <span className="font-semibold text-slate-200">
                  Question Palette &mdash; General Intelligence
                </span>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 font-mono font-semibold">
                    -0.25 Neg.
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-slate-800 text-amber-300 font-mono font-semibold">
                    41:19 Left
                  </span>
                </div>
              </div>

              {/* Status Legend */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px] font-medium text-slate-300 mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-emerald-500 text-slate-950 font-mono text-[10px] font-bold flex items-center justify-center">
                    12
                  </span>
                  <span>Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-rose-500 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                    3
                  </span>
                  <span>Not Answered</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-purple-500 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                    2
                  </span>
                  <span>Marked</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-slate-700 text-slate-300 font-mono text-[10px] font-bold flex items-center justify-center">
                    8
                  </span>
                  <span>Not Visited</span>
                </div>
              </div>

              {/* Mini Question Grid Tiles */}
              <div className="grid grid-cols-8 sm:grid-cols-10 gap-2 font-mono text-xs font-semibold">
                <span className="h-8 rounded-lg bg-emerald-500/90 text-slate-950 flex items-center justify-center">
                  01
                </span>
                <span className="h-8 rounded-lg bg-emerald-500/90 text-slate-950 flex items-center justify-center">
                  02
                </span>
                <span className="h-8 rounded-lg bg-rose-500/90 text-slate-950 flex items-center justify-center">
                  03
                </span>
                <span className="h-8 rounded-lg bg-emerald-500/90 text-slate-950 flex items-center justify-center">
                  04
                </span>
                <span className="h-8 rounded-lg bg-purple-500/90 text-white flex items-center justify-center">
                  05
                </span>
                <span className="h-8 rounded-lg bg-emerald-500/90 text-slate-950 flex items-center justify-center">
                  06
                </span>
                <span className="h-8 rounded-lg bg-blue-600 ring-2 ring-blue-300 text-white flex items-center justify-center">
                  07
                </span>
                <span className="h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 flex items-center justify-center">
                  08
                </span>
                <span className="hidden sm:flex h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 items-center justify-center">
                  09
                </span>
                <span className="hidden sm:flex h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 items-center justify-center">
                  10
                </span>
              </div>
            </div>
          </div>

          {/* Bento Card 3: Zero Login. Zero Spam Calls. */}
          <div className="lg:col-span-5 rounded-3xl bg-slate-50 p-6 sm:p-8 border border-slate-200/90 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-4">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <h3 className="font-display font-bold text-2xl text-slate-900">Zero Login. Zero Spam Calls.</h3>
              <p className="text-slate-600 text-sm mt-2">
                Click any paper and start practising immediately. We never ask for your phone
                number, OTP, or push aggressive sales popups.
              </p>
            </div>

            {/* Instant Start Visual Flow */}
            <div className="mt-6 space-y-2.5">
              <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm">
                <span className="text-slate-600 line-through">Enter Mobile Number &amp; OTP</span>
                <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                  Skipped
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-white border border-slate-200 text-sm">
                <span className="text-slate-600 line-through">Counselor Upsell Calls</span>
                <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                  Never
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900">
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                  1-Click Instant Test Start
                </span>
                <span className="font-mono text-xs text-emerald-700 font-bold">Free</span>
              </div>
            </div>
          </div>

          {/* Bento Card 4: 1-Click Branded Scorecard PNG */}
          <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-6 sm:p-8 border border-blue-200/70 flex flex-col justify-between">
            <div>
              <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center mb-4 shadow-md shadow-blue-600/20">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
              </div>
              <h3 className="font-display font-bold text-2xl text-slate-900">1-Click Branded Scorecard PNG</h3>
              <p className="text-slate-600 text-sm mt-2">
                Export a crisp summary image of your score, accuracy, and cutoff status to log your daily
                progress or compare in study groups.
              </p>
            </div>

            {/* Mini Downloadable Scorecard Preview */}
            <div className="mt-6 rounded-2xl bg-navy-950 text-white p-4 border border-slate-800 shadow-lg">
              <div className="flex items-center justify-between text-[11px] text-slate-300 mb-3">
                <span className="font-display font-bold text-white">
                  OpenMockTest<span className="text-blue-400">.com</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                  Cutoff Cleared
                </span>
              </div>
              <div className="flex items-center gap-4">
                {/* Score Ring */}
                <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                  <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                    <circle cx="32" cy="32" r="26" fill="none" stroke="#1E293B" strokeWidth="6"></circle>
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="6"
                      strokeDasharray="163.3"
                      strokeDashoffset="22"
                      strokeLinecap="round"
                    ></circle>
                  </svg>
                  <span className="absolute font-mono font-bold text-xs text-white">79%</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-slate-300">Sample Scorecard: RRB NTPC</div>
                  <div className="font-mono font-bold text-xl text-white mt-0.5">
                    78.5 <span className="text-xs text-slate-300 font-normal">/ 100</span>
                  </div>
                  <div className="text-[11px] text-emerald-400 mt-0.5">
                    Accuracy: 91.2% &bull; 52m 14s
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bento Card 2 (Large): Chapter-Wise Accuracy Heatmap */}
          <div className="lg:col-span-7 rounded-3xl bg-white p-6 sm:p-8 border border-slate-200/90 shadow-sm flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold mb-4">
                Result Page Intelligence
              </div>
              <h3 className="font-display font-bold text-2xl text-slate-900">Chapter-Wise Accuracy Heatmap</h3>
              <p className="text-slate-600 text-sm mt-2 max-w-xl">
                Stop guessing where you lost marks. Our post-test breakdown pinpoints exact chapters draining
                your score so your next revision hour counts.
              </p>
            </div>

            {/* Sample Chapter Accuracy Bars */}
            <div className="mt-6 space-y-4 rounded-2xl bg-slate-50 border border-slate-200/80 p-5">
              {/* Bar 1 */}
              <div>
                <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                  <span className="font-semibold text-slate-800">Percentage &amp; Ratio</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                      Strong
                    </span>
                    <span className="font-mono font-bold text-slate-900">90%</span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 animate-bar"
                    style={{ width: '90%' }}
                  ></div>
                </div>
              </div>

              {/* Bar 2 */}
              <div>
                <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                  <span className="font-semibold text-slate-800">Simplification &amp; Number System</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
                      On Track
                    </span>
                    <span className="font-mono font-bold text-slate-900">82%</span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500 animate-bar"
                    style={{ width: '82%' }}
                  ></div>
                </div>
              </div>

              {/* Bar 3 */}
              <div>
                <div className="flex items-center justify-between text-xs sm:text-sm mb-1.5">
                  <span className="font-semibold text-slate-800">Compound Interest</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-md">
                      Needs Focus
                    </span>
                    <span className="font-mono font-bold text-rose-700">35%</span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500 animate-bar"
                    style={{ width: '35%' }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
