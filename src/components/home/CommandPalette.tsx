'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EXAM_HUBS } from '@/config/exams';
import { HOME_TOOLS } from '@/config/home';
import { trapDialogFocus } from '@/lib/focus-trap';

type CommandPaletteProps = {
  open: boolean;
  onClose: () => void;
};

type PaletteItem = {
  name: string;
  url: string;
  categoryLabel: string;
  subtitle: string;
  keywords: string;
};

const ALL_ITEMS: readonly PaletteItem[] = [
  ...EXAM_HUBS.map((exam) => ({
    name: exam.name,
    url: exam.url,
    categoryLabel: exam.categoryLabel,
    subtitle: exam.subtitle,
    keywords: exam.keywords,
  })),
  ...HOME_TOOLS,
];

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return ALL_ITEMS;
    return ALL_ITEMS.filter(
      (item) =>
        item.name.toLowerCase().includes(needle) ||
        item.subtitle.toLowerCase().includes(needle) ||
        item.categoryLabel.toLowerCase().includes(needle) ||
        item.keywords.toLowerCase().includes(needle),
    );
  }, [query]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setQuery('');
      setSelectedIndex(0);
      inputRef.current?.focus();
      const focusTimer = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(focusTimer);
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      previousFocusRef.current?.focus();
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleWindowKeyDown);
    return () => window.removeEventListener('keydown', handleWindowKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const active = resultsRef.current?.querySelector<HTMLElement>(
      `[data-cmd-index="${selectedIndex}"]`,
    );
    active?.scrollIntoView({ block: 'nearest' });
  }, [open, selectedIndex]);

  function moveSelection(direction: 1 | -1) {
    if (filteredItems.length === 0) return;
    setSelectedIndex(
      (current) => (current + direction + filteredItems.length) % filteredItems.length,
    );
  }

  function openItem(item: PaletteItem | undefined) {
    if (!item) return;
    onClose();
    router.push(item.url);
  }

  return (
    <div
      id="cmdPaletteModal"
      ref={modalRef}
      className={`${open ? '' : 'hidden '}fixed inset-0 z-[60] bg-slate-950/75 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cmdModalTitle"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onClose();
          return;
        }
        trapDialogFocus(modalRef.current, event);
      }}
    >
      <div className="site-dialog w-full max-w-xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <svg className="w-5 h-5 text-blue-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.1 5.1a7.5 7.5 0 0011.55 11.55z"
            />
          </svg>
          <input
            id="cmdPaletteInput"
            ref={inputRef}
            type="text"
            placeholder="Search all 16 exams, typing test, or weekly mocks..."
            autoComplete="off"
            className="w-full text-sm sm:text-base text-slate-900 placeholder-slate-400 focus:outline-none"
            aria-label="Command palette search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls="cmdPaletteResults"
            aria-activedescendant={
              open && filteredItems.length > 0 ? `cmd-option-${selectedIndex}` : undefined
            }
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                moveSelection(1);
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                moveSelection(-1);
              } else if (event.key === 'Enter') {
                event.preventDefault();
                openItem(filteredItems[selectedIndex]);
              }
            }}
          />
          <button
            id="closeCmdPaletteBtn"
            type="button"
            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-mono font-semibold text-slate-500"
            onClick={onClose}
          >
            ESC
          </button>
        </div>

        <div id="cmdModalTitle" className="sr-only">
          Quick Search Exams and Tools
        </div>

        {/* Search Results List */}
        <div
          id="cmdPaletteResults"
          ref={resultsRef}
          className="max-h-80 overflow-y-auto p-2 space-y-1"
          role="listbox"
          aria-label="Exam and tool results"
        >
          {open
            ? filteredItems.length === 0
              ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    No exams or tools matched &quot;
                    <span className="font-semibold text-slate-800">{query.trim()}</span>&quot;.
                  </div>
                )
              : filteredItems.map((item, index) => (
                  <Link
                    key={`${item.url}-${item.name}`}
                    href={item.url}
                    prefetch={false}
                    id={`cmd-option-${index}`}
                    data-cmd-index={index}
                    role="option"
                    aria-selected={index === selectedIndex}
                    className={`cmd-item flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl transition-colors ${
                      index === selectedIndex
                        ? 'bg-blue-50 text-blue-900'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                    onMouseEnter={() => setSelectedIndex(index)}
                    onClick={onClose}
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm truncate">{item.name}</div>
                      <div className="text-xs text-slate-500 truncate">{item.subtitle}</div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        index === selectedIndex
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.categoryLabel}
                    </span>
                  </Link>
                ))
            : null}
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="font-mono px-1.5 py-0.5 rounded bg-white border border-slate-300">↑</kbd>{' '}
              <kbd className="font-mono px-1.5 py-0.5 rounded bg-white border border-slate-300">↓</kbd>{' '}
              Navigate
            </span>
            <span>
              <kbd className="font-mono px-1.5 py-0.5 rounded bg-white border border-slate-300">↵</kbd>{' '}
              Open
            </span>
          </div>
          <span className="font-mono text-slate-600">OpenMockTest Search</span>
        </div>
      </div>
    </div>
  );
}
