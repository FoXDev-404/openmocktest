import { z } from 'zod';

export const bookmarkPrefix = 'omt:bookmark:v1:';
const questionId = z.uuid();

export function loadGuestBookmarks(ids: readonly string[], storage: Storage): Set<string> {
  return new Set(ids.filter(id => questionId.safeParse(id).success && storage.getItem(bookmarkPrefix + id) === '1'));
}

export function setGuestBookmark(id: string, save: boolean, storage: Storage) {
  const key = bookmarkPrefix + questionId.parse(id);
  if (save) storage.setItem(key, '1');
  else storage.removeItem(key);
}

export const reviewCopy = {
  en: {
    marked: 'Marked for review', bookmarked: 'Bookmarked', remove: 'Remove bookmark',
    saved: 'Saved on this device. Sign in to save future bookmarks to your account.',
    removed: 'Bookmark removed from this device.',
    failed: 'Could not update bookmarks on this device.',
  },
  hi: {
    marked: 'समीक्षा के लिए चिह्नित', bookmarked: 'बुकमार्क किए गए', remove: 'बुकमार्क हटाएँ',
    saved: 'इस डिवाइस पर सहेजा गया। आगे के बुकमार्क खाते में सहेजने के लिए साइन इन करें।',
    removed: 'इस डिवाइस से बुकमार्क हटा दिया गया।',
    failed: 'इस डिवाइस पर बुकमार्क बदले नहीं जा सके।',
  },
} as const;
