import type { ComponentPropsWithoutRef, ReactNode } from 'react';

export type SortDirection = 'ascending' | 'descending' | 'none';

export type DataTableProps = ComponentPropsWithoutRef<'table'> & {
  caption: ReactNode;
  captionVisuallyHidden?: boolean;
  captionClassName?: string;
};

export function DataTable({
  caption,
  captionVisuallyHidden = false,
  captionClassName,
  children,
  ...tableProps
}: DataTableProps) {
  const resolvedCaptionClassName = captionVisuallyHidden
    ? captionClassName
      ? `sr-only ${captionClassName}`
      : 'sr-only'
    : captionClassName;

  return (
    <table {...tableProps}>
      <caption className={resolvedCaptionClassName}>{caption}</caption>
      {children}
    </table>
  );
}

export type SortableThProps = Omit<ComponentPropsWithoutRef<'th'>, 'onClick' | 'aria-sort' | 'scope'> & {
  sortDirection: SortDirection;
  onSort: () => void;
  indicatorId?: string;
  buttonClassName?: string;
  indicatorClassName?: string;
};

export function SortableTh({
  sortDirection,
  onSort,
  children,
  indicatorId,
  buttonClassName,
  indicatorClassName = 'text-[10px]',
  className,
  ...thProps
}: SortableThProps) {
  const glyph = sortDirection === 'ascending' ? '▲' : sortDirection === 'descending' ? '▼' : '';
  const baseButtonClass =
    'inline-flex items-center gap-1 font-bold uppercase tracking-wider text-inherit bg-transparent border-0 p-0 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--site-brand)] focus-visible:ring-offset-1';

  return (
    <th scope="col" aria-sort={sortDirection} className={className} {...thProps}>
      <button
        type="button"
        onClick={onSort}
        className={buttonClassName ? `${baseButtonClass} ${buttonClassName}` : baseButtonClass}
      >
        {children}{' '}
        <span id={indicatorId} aria-hidden="true" className={indicatorClassName}>
          {glyph}
        </span>
      </button>
    </th>
  );
}
