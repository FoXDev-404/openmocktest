'use client';

import { useId, type HTMLAttributes, type ReactNode } from 'react';

export type AccordionProps = HTMLAttributes<HTMLDivElement> & {
  children?: ReactNode;
};

export function Accordion({ children, ...rest }: AccordionProps) {
  return <div {...rest}>{children}</div>;
}

export type AccordionItemProps = {
  isOpen: boolean;
  onToggle: () => void;
  trigger: ReactNode;
  children?: ReactNode;
  headingLevel?: 'h2' | 'h3' | 'h4';
  lang?: string;
  className?: string;
  headingClassName?: string;
  triggerClassName?: string;
  panelClassName?: string;
  panelInnerClassName?: string;
};

/**
 * Accessible disclosure / accordion item (WCAG 2.2 SC 1.3.1 & SC 4.1.2).
 * Wraps the trigger button inside a semantic heading, wires aria-expanded and
 * aria-controls to the controlled panel, and sets `hidden` on collapsed panels
 * so collapsed text is absent from both layout and the accessibility tree.
 */
export function AccordionItem({
  isOpen,
  onToggle,
  trigger,
  children,
  headingLevel = 'h3',
  lang,
  className = '',
  headingClassName = 'm-0',
  triggerClassName = '',
  panelClassName = '',
  panelInnerClassName = 'overflow-hidden',
}: AccordionItemProps) {
  const baseId = useId();
  const triggerId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;
  const Heading = headingLevel;

  return (
    <div className={className} lang={lang} data-open={isOpen ? 'true' : 'false'}>
      <Heading className={headingClassName}>
        <button
          id={triggerId}
          type="button"
          className={triggerClassName}
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
        >
          {trigger}
        </button>
      </Heading>
      <div
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        hidden={!isOpen}
        className={panelClassName}
      >
        <div className={panelInnerClassName}>{children}</div>
      </div>
    </div>
  );
}
