'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EXAM_HUBS } from '@/config/exams';
import { HOME_TOOLS } from '@/config/home';
import { trapDialogFocus } from '@/lib/focus-trap';

export type PaletteItem = {
  name: string;
  url: string;
  categoryLabel: string;
  subtitle: string;
  keywords: string;
};

type CommandPaletteProps = {
  open: boolean;
  onClose: () => void;
  extraItems?: readonly PaletteItem[];
};

const DEFAULT_ITEMS: readonly PaletteItem[] = [
  ...EXAM_HUBS.map((exam) => ({
    name: exam.name,
    url: exam.url,
    categoryLabel: exam.categoryLabel,
    subtitle: exam.subtitle,
    keywords: exam.keywords,
  })),
  ...HOME_TOOLS,
];

function mergePaletteItems(extraItems?: readonly PaletteItem[]): readonly PaletteItem[] {
  if (!extraItems || extraItems.length === 0) return DEFAULT_ITEMS;
  const seen = new Set<string>();
  const merged: PaletteItem[] = [];
  for (const item of [...extraItems, ...DEFAULT_ITEMS]) {
    const key = `${item.url}|${item.name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

function CommandPaletteDialog({
  onClose,
  extraItems,
}: {
  onClose: () => void;
  extraItems?: readonly PaletteItem[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const allItems = useMemo(() => mergePaletteItems(extraItems), [extraItems]);

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return allItems;
    return allItems.filter(
      (item) =>
        item.name.toLowerCase().includes(needle) ||
        item.subtitle.toLowerCase().includes(needle) ||
        item.categoryLabel.toLowerCase().includes(needle) ||
        item.keywords.toLowerCase().includes(needle),
    );
  }, [allItems, query]);

  useEffect(() => {
    inputRef.current?.focus();
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(focusTimer);
  }, []);

  useEffect(() => {
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', handleWindowKeyDown);
    return () => window.removeEventListener('keydown', handleWindowKeyDown);
  }, [onClose]);

  useEffect(() => {
    const active = resultsRef.current?.querySelector<HTMLElement>(
      `[data-cmd-index="${selectedIndex}"]`,
    );
    active?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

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
      className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4"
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
      <div className="site-dialog w-full max-w-[600px] overflow-hidden animate-fade-slide">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <svg
            className="w-5 h-5 text-blue-600 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            id="cmdPaletteInput"
            ref={inputRef}
            type="text"
            placeholder="Search all 16 exams, typing test, or weekly mocks..."
            autoComplete="off"
            className="w-full rounded-md bg-transparent text-sm sm:text-[15px] text-slate-900 placeholder-slate-400"
            aria-label="Command palette search"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={filteredItems.length > 0}
            aria-controls="cmdPaletteResults"
            aria-activedescendant={
              filteredItems.length > 0 ? `cmd-option-${selectedIndex}` : undefined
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
            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-mono font-semibold text-slate-700 shrink-0 transition-colors"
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
          className={
            filteredItems.length === 0
              ? 'hidden'
              : 'max-h-80 overflow-y-auto p-2 space-y-1 thin-scroll'
          }
          role="listbox"
          aria-label="Exam and tool results"
        >
          {filteredItems.map((item, index) => (
            <Link
              key={`${item.url}-${item.name}`}
              href={item.url}
              prefetch={false}
              id={`cmd-option-${index}`}
              data-cmd-index={index}
              role="option"
              tabIndex={-1}
              aria-selected={index === selectedIndex}
              className={`cmd-item flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-colors ${
                index === selectedIndex
                  ? 'bg-blue-50/90 border-blue-100 text-slate-900'
                  : 'border-transparent hover:bg-slate-50 text-slate-800'
              }`}
              onMouseEnter={() => setSelectedIndex(index)}
              onClick={onClose}
            >
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm truncate">{item.name}</div>
                {item.subtitle && (
                  <div className="text-xs text-slate-600 truncate mt-0.5">{item.subtitle}</div>
                )}
              </div>
              <span
                className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  index === selectedIndex
                    ? 'bg-white text-blue-700 border-blue-200/80'
                    : 'bg-slate-100 text-slate-600 border-slate-200/70'
                }`}
              >
                {item.categoryLabel}
              </span>
            </Link>
          ))}
        </div>

        <div
          id="cmdPaletteStatus"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={
            filteredItems.length === 0
              ? 'py-10 px-4 text-center text-sm text-slate-600'
              : 'sr-only'
          }
        >
          {filteredItems.length === 0 ? (
            <>
              No exams or tools matched &quot;
              <span className="font-semibold text-slate-800">{query.trim()}</span>&quot;.
            </>
          ) : null}
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11.5px] text-slate-600">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                ↑ ↓
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                ↵
              </kbd>
              <span>Open</span>
            </span>
          </div>
          <span className="font-medium text-slate-600">OpenMockTest Search</span>
        </div>
      </div>
    </div>
  );
}

export function CommandPalette({ open, onClose, extraItems }: CommandPaletteProps) {
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      previousFocusRef.current?.focus();
    }
  }, [open]);

  if (!open) {
    return (
      <div
        id="cmdPaletteModal"
        className="hidden"
        role="dialog"
        aria-modal="true"
        aria-hidden="true"
      />
    );
  }

  return <CommandPaletteDialog onClose={onClose} extraItems={extraItems} />;
}
