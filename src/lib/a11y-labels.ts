import { a11yActionCopy } from '@/lib/i18n';
import type { Lang } from '@/types/domain';

function cleanTarget(target: string): string {
  return target.replace(/\s+/gu, ' ').trim();
}

export function formatActionLabel(
  action: 'view' | 'moveUp' | 'moveDown' | 'remove',
  target: string,
  lang: Lang = 'en',
): string {
  const copy = a11yActionCopy[lang];
  const label = cleanTarget(target);
  if (!label) return copy[action];
  return lang === 'hi' ? `${label} ${copy[action]}` : `${copy[action]} ${label}`;
}

export function formatQuestionTarget(
  questionNo: number | string | null | undefined,
  fallback: string,
  lang: Lang = 'en',
): string {
  if (questionNo !== null && questionNo !== undefined && String(questionNo).trim() !== '') {
    return `${a11yActionCopy[lang].questionPrefix} ${String(questionNo).trim()}`;
  }
  return cleanTarget(fallback).slice(0, 60);
}

export function viewQuestionLabel(target: string, lang: Lang = 'en'): string {
  return formatActionLabel('view', target, lang);
}

export function moveUpLabel(target: string, lang: Lang = 'en'): string {
  return formatActionLabel('moveUp', target, lang);
}

export function moveDownLabel(target: string, lang: Lang = 'en'): string {
  return formatActionLabel('moveDown', target, lang);
}

export function removeItemLabel(target: string, lang: Lang = 'en'): string {
  return formatActionLabel('remove', target, lang);
}
