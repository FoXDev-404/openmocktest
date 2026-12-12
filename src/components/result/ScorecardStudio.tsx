'use client';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { browserClient } from '@/lib/supabase/client';
import { downloadBlob } from '@/lib/result-analysis';
import { t } from '@/lib/i18n';
import { drawScorecard } from './drawScorecard';
import type { AnalysisProps } from './ChapterTable';

export type StudioActions = { open: () => void; download: () => Promise<void> };
const states = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];
export function ScorecardStudio({
  ref,
  authenticated,
  caption,
  copyCaption,
  onToast,
  ...props
}: AnalysisProps & {
  ref: Ref<StudioActions>;
  authenticated: boolean;
  caption: string;
  copyCaption: (s: string) => Promise<void>;
  onToast: (s: string) => void;
}) {
  const { lang, test, result, sections } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const [profile, setProfile] = useState({ name: '', state: '', category: '' });
  const [editedName, setName] = useState<string>();
  const [editedState, setState] = useState<string>();
  const [editedCategory, setCategory] = useState<string>();
  const name = editedName ?? profile.name,
    state = editedState ?? profile.state,
    category = editedCategory ?? profile.category;
  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    async function load() {
      const { data } = await browserClient()
        .from('profiles')
        .select('display_name,state,category')
        .maybeSingle();
      if (data && active)
        setProfile({ name: data.display_name ?? '', state: data.state ?? '', category: data.category ?? '' });
    }
    void load().catch(() => {});
    return () => {
      active = false;
    };
  }, [authenticated]);
  useEffect(() => {
    const target = preview.current;
    if (!target) return;
    let active = true;
    const buffer = document.createElement('canvas');
    buffer.width = buffer.height = 1080;
    void drawScorecard(buffer, { lang, test, result, sections }, name, state, category)
      .then(() => {
        if (active) target.getContext('2d')?.drawImage(buffer, 0, 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [name, state, category, lang, test, result, sections]);
  async function download() {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1080;
      await drawScorecard(canvas, props, name, state, category);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error();
      downloadBlob(blob, test.slug + '-scorecard.png');
    } catch {
      onToast(lang === 'hi' ? 'PNG सहेजा नहीं जा सका।' : 'Could not download the scorecard.');
    }
  }
  useImperativeHandle(ref, () => ({ open: () => dialog.current?.showModal(), download }));
  return (
    <dialog
      ref={dialog}
      id="png-modal"
      className="no-print fixed inset-0 m-0 h-dvh w-screen max-w-none max-h-none z-50 bg-slate-950/75 backdrop-blur-sm hidden open:flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="png-modal-title"
    >
      <div className="bg-white w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-slate-200">
        <div className="bg-[#0F2544] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <div>
            <h2
              id="png-modal-title"
              className="text-sm sm:text-base font-extrabold"
              data-i18n="pngModalTitle"
            >
              {t(lang, 'pngModalTitle')}
            </h2>
            <p className="text-[11px] text-slate-300" data-i18n="pngModalSub">
              {t(lang, 'pngModalSub')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white"
            aria-label="Close Modal"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          <div className="md:col-span-5 space-y-3.5">
            <div>
              <label
                htmlFor="png-name-input"
                className="block text-xs font-bold text-slate-700 mb-1"
                data-i18n="lblStudentName"
              >
                {t(lang, 'lblStudentName')}
              </label>
              <input
                type="text"
                id="png-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Rahul Verma"
                maxLength={28}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
            <div>
              <label
                htmlFor="png-state-input"
                className="block text-xs font-bold text-slate-700 mb-1"
                data-i18n="lblStudentState"
              >
                {t(lang, 'lblStudentState')}
              </label>
              <select
                id="png-state-input"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <option value="">-- Select State --</option>
                {state && !states.includes(state) && <option>{state}</option>}
                {states.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="png-cat-input"
                className="block text-xs font-bold text-slate-700 mb-1"
                data-i18n="lblStudentCat"
              >
                {t(lang, 'lblStudentCat')}
              </label>
              <select
                id="png-cat-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <option value="">-- Select Category --</option>
                <option value="UR">UR (General)</option>
                <option value="OBC">OBC</option>
                <option value="EWS">EWS</option>
                <option value="SC">SC</option>
                <option value="ST">ST</option>
              </select>
            </div>

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => void download()}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0F2544] hover:bg-[#16335B] text-white text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <svg
                  className="w-4 h-4 text-[#F59E0B]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                  />
                </svg>
                <span data-i18n="btnSavePngFile">{t(lang, 'btnSavePngFile')}</span>
              </button>
              <button
                type="button"
                onClick={() => void copyCaption([caption, name, state, category].filter(Boolean).join(' • '))}
                className="w-full py-2 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] border border-blue-200 text-xs font-bold transition-colors"
                data-i18n="btnCopyFbWithPng"
              >
                {t(lang, 'btnCopyFbWithPng')}
              </button>
            </div>
          </div>

          <div className="md:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[420px] aspect-square rounded-2xl overflow-hidden border border-slate-300 shadow-md bg-[#0F2544]">
              <canvas
                ref={preview}
                id="scorecard-canvas"
                width="1080"
                height="1080"
                className="w-full h-full block"
              ></canvas>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              High-resolution 1080×1080 PNG ready for WhatsApp Status, Instagram &amp; FB Groups.
            </p>
          </div>
        </div>
      </div>
    </dialog>
  );
}
