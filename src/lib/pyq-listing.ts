export const PYQ_PAGE_SIZE = 6;

export type PyqPage<T> = {
  page: number;
  totalPages: number;
  items: T[];
  rangeStart: number;
  rangeEnd: number;
};

export type PaginationToken = number | 'ellipsis';

function toInteger(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.trunc(value) : fallback;
}

export function paginatePyqs<T>(
  items: readonly T[],
  requestedPage: number,
  pageSize: number = PYQ_PAGE_SIZE,
): PyqPage<T> {
  const safePageSize = pageSize >= 1 ? Math.floor(pageSize) : PYQ_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(items.length / safePageSize));
  const page = Math.min(Math.max(1, toInteger(requestedPage, 1)), totalPages);
  const startIndex = (page - 1) * safePageSize;
  const pageItems = items.slice(startIndex, startIndex + safePageSize);
  return {
    page,
    totalPages,
    items: pageItems,
    rangeStart: pageItems.length > 0 ? startIndex + 1 : 0,
    rangeEnd: pageItems.length > 0 ? startIndex + pageItems.length : 0,
  };
}

export function paginationModel(
  currentPage: number,
  totalPages: number,
  maxVisible = 5,
): PaginationToken[] {
  const total = Math.max(0, toInteger(totalPages, 0));
  if (total === 0) return [];
  const visible = Math.max(3, toInteger(maxVisible, 5));
  const current = Math.min(Math.max(1, toInteger(currentPage, 1)), total);

  if (total <= visible + 1) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  if (current <= visible - 2) {
    return [
      ...Array.from({ length: visible }, (_, index) => index + 1),
      'ellipsis',
      total,
    ];
  }

  if (current >= total - 2) {
    return [
      1,
      'ellipsis',
      ...Array.from({ length: visible }, (_, index) => total - visible + 1 + index),
    ];
  }

  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}
