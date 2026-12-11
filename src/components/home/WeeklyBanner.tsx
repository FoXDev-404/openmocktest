'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { mockTestPath } from '@/config/routes';

type Countdown = {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
};

const EMPTY_COUNTDOWN: Countdown = { days: '00', hours: '00', minutes: '00', seconds: '00' };

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function nextSunday2100Ist(now: Date): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const daysAhead = (7 - ist.getUTCDay()) % 7;
  const targetIstMs = Date.UTC(
    ist.getUTCFullYear(),
    ist.getUTCMonth(),
    ist.getUTCDate() + daysAhead,
    21,
    0,
    0,
  );
  const targetMs = targetIstMs - IST_OFFSET_MS;
  return new Date(targetMs <= now.getTime() ? targetMs + 7 * 24 * 60 * 60 * 1000 : targetMs);
}

function countdownTo(target: Date): Countdown {
  const diff = Math.max(0, target.getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export function WeeklyBanner() {
  const [countdown, setCountdown] = useState<Countdown>(EMPTY_COUNTDOWN);

  useEffect(() => {
    let target = nextSunday2100Ist(new Date());

    function update() {
      if (target.getTime() <= Date.now()) {
        target = nextSunday2100Ist(new Date());
      }
      setCountdown(countdownTo(target));
    }

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative z-20 -mt-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-xl shadow-slate-900/10 p-4 sm:p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="shrink-0 w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                  d="M13 10V3L4 14h7v7l9-11h-7z"
                />
              </svg>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-bold uppercase tracking-wide">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span>
                  Live Weekly Test
                </span>
                <span className="text-xs font-mono font-medium text-slate-500">
                  80 Qs &bull; 60 Mins &bull; All-India Rank
                </span>
              </div>
              <h2 className="font-display font-bold text-slate-900 text-sm sm:text-base mt-1">
                Sunday All-India Free Mock &mdash; SSC GD 2027 Full Practice Set 1
              </h2>
            </div>
          </div>

          <div className="w-full lg:w-auto flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-3 sm:gap-4 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
            {/* Live Countdown */}
            <div
              className="flex items-center gap-1.5 font-mono text-xs"
              aria-label="Time remaining for weekly mock"
            >
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-center min-w-[44px]">
                <div id="cdDays" className="font-bold text-sm leading-none">
                  {countdown.days}
                </div>
                <div className="text-[9px] text-slate-400 uppercase mt-0.5">Days</div>
              </div>
              <span className="text-slate-400 font-bold">:</span>
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-center min-w-[44px]">
                <div id="cdHrs" className="font-bold text-sm leading-none">
                  {countdown.hours}
                </div>
                <div className="text-[9px] text-slate-400 uppercase mt-0.5">Hrs</div>
              </div>
              <span className="text-slate-400 font-bold">:</span>
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-center min-w-[44px]">
                <div id="cdMin" className="font-bold text-sm leading-none">
                  {countdown.minutes}
                </div>
                <div className="text-[9px] text-slate-400 uppercase mt-0.5">Min</div>
              </div>
              <span className="text-slate-400 font-bold">:</span>
              <div className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-center min-w-[44px]">
                <div id="cdSec" className="font-bold text-sm leading-none">
                  {countdown.seconds}
                </div>
                <div className="text-[9px] text-blue-100 uppercase mt-0.5">Sec</div>
              </div>
            </div>

            <Link
              prefetch={false}
              href={mockTestPath('ssc-gd', 'full-practice-set-1')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
            >
              <span>Attempt Free Now</span>{' '}
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
