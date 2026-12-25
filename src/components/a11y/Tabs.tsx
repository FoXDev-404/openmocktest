'use client';

import {
  createContext,
  useContext,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';

export type TabOrientation = 'horizontal' | 'vertical';

export function resolveRovingTabIndex(
  key: string,
  currentIndex: number,
  count: number,
  orientation: TabOrientation = 'horizontal',
): number | null {
  if (count <= 0) return null;
  const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight';
  const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft';
  if (key === nextKey) return (currentIndex + 1) % count;
  if (key === prevKey) return (currentIndex - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

function sanitizeIdPart(value: string | number): string {
  return String(value).replace(/[^a-zA-Z0-9_-]/g, '-');
}

export type UseRovingTabsOptions<T extends string | number> = {
  values: readonly T[];
  activeValue: T;
  onChange: (value: T) => void;
  idPrefix?: string;
  panelId?: string;
  orientation?: TabOrientation;
};

export function useRovingTabs<T extends string | number>({
  values,
  activeValue,
  onChange,
  idPrefix,
  panelId: customPanelId,
  orientation = 'horizontal',
}: UseRovingTabsOptions<T>) {
  const reactId = useId();
  const prefix = idPrefix ? `${idPrefix}-${reactId}` : reactId;
  const panelId = customPanelId ?? `${prefix}-panel`;
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function getTabId(value: T): string {
    return `${prefix}-tab-${sanitizeIdPart(value)}`;
  }

  const activeTabId = getTabId(activeValue);

  function handleTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    const nextIndex = resolveRovingTabIndex(event.key, index, values.length, orientation);
    if (nextIndex === null) return;
    const nextValue = values[nextIndex];
    if (nextValue === undefined) return;
    event.preventDefault();
    onChange(nextValue);
    tabRefs.current[nextIndex]?.focus();
  }

  function getTabListProps(ariaLabel: string) {
    return {
      role: 'tablist' as const,
      'aria-label': ariaLabel,
      'aria-orientation': orientation === 'vertical' ? ('vertical' as const) : undefined,
    };
  }

  function getTabProps(value: T, index: number) {
    const isSelected = value === activeValue;
    return {
      id: getTabId(value),
      ref: (el: HTMLButtonElement | null) => {
        tabRefs.current[index] = el;
      },
      type: 'button' as const,
      role: 'tab' as const,
      'aria-selected': isSelected,
      'aria-controls': panelId,
      tabIndex: isSelected ? 0 : -1,
      onClick: () => onChange(value),
      onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => handleTabKeyDown(event, index),
    };
  }

  function getTabPanelProps() {
    return {
      id: panelId,
      role: 'tabpanel' as const,
      'aria-labelledby': activeTabId,
    };
  }

  return {
    activeTabId,
    panelId,
    getTabId,
    getTabListProps,
    getTabProps,
    getTabPanelProps,
  };
}

type TabsContextValue = {
  activeValue: string | number;
  activeTabId: string;
  panelId: string;
  orientation: TabOrientation;
  getTabProps: (
    value: string | number,
    index: number,
  ) => {
    id: string;
    ref: (el: HTMLButtonElement | null) => void;
    type: 'button';
    role: 'tab';
    'aria-selected': boolean;
    'aria-controls': string;
    tabIndex: number;
    onClick: () => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
  };
  getTabPanelProps: () => {
    id: string;
    role: 'tabpanel';
    'aria-labelledby': string;
  };
};

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error('TabList, Tab, and TabPanel must be used within a <Tabs> provider.');
  }
  return ctx;
}

export type TabsProps<T extends string | number> = UseRovingTabsOptions<T> & {
  children?: ReactNode;
};

export function Tabs<T extends string | number>({
  values,
  activeValue,
  onChange,
  idPrefix,
  panelId,
  orientation = 'horizontal',
  children,
}: TabsProps<T>) {
  const roving = useRovingTabs({
    values,
    activeValue,
    onChange,
    idPrefix,
    panelId,
    orientation,
  });

  const contextValue: TabsContextValue = {
    activeValue,
    activeTabId: roving.activeTabId,
    panelId: roving.panelId,
    orientation,
    getTabProps: (value, index) => roving.getTabProps(value as T, index),
    getTabPanelProps: roving.getTabPanelProps,
  };

  return <TabsContext.Provider value={contextValue}>{children}</TabsContext.Provider>;
}

export type TabListProps = Omit<HTMLAttributes<HTMLDivElement>, 'role'> & {
  'aria-label': string;
};

export function TabList({ 'aria-label': ariaLabel, ...rest }: TabListProps) {
  const { orientation } = useTabsContext();
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      aria-orientation={orientation === 'vertical' ? 'vertical' : undefined}
      {...rest}
    />
  );
}

export type TabProps<T extends string | number = string | number> = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'role' | 'type' | 'aria-selected' | 'aria-controls' | 'tabIndex' | 'value'
> & {
  value: T;
  index: number;
};

export function Tab<T extends string | number = string | number>({
  value,
  index,
  onClick,
  onKeyDown,
  ...rest
}: TabProps<T>) {
  const { getTabProps } = useTabsContext();
  const tabProps = getTabProps(value, index);

  return (
    <button
      {...rest}
      id={tabProps.id}
      ref={tabProps.ref}
      type="button"
      role="tab"
      aria-selected={tabProps['aria-selected']}
      aria-controls={tabProps['aria-controls']}
      tabIndex={tabProps.tabIndex}
      onClick={(event) => {
        tabProps.onClick();
        onClick?.(event);
      }}
      onKeyDown={(event) => {
        tabProps.onKeyDown(event);
        onKeyDown?.(event);
      }}
    />
  );
}

export type TabPanelProps = Omit<HTMLAttributes<HTMLDivElement>, 'role' | 'aria-labelledby'>;

export function TabPanel(props: TabPanelProps) {
  const { getTabPanelProps } = useTabsContext();
  const panelProps = getTabPanelProps();
  return (
    <div
      {...props}
      id={props.id ?? panelProps.id}
      role={panelProps.role}
      aria-labelledby={panelProps['aria-labelledby']}
    />
  );
}
