import { Fragment, type ReactNode } from 'react';
import { hasDevanagari, splitBilingualSegments } from '@/lib/lang';
import type { Lang } from '@/types/domain';

export { hasDevanagari, splitBilingualSegments };

type TextTag = 'span' | 'p' | 'div';

type MixedBilingualTextProps = {
  text: string;
  /** Explicit BCP 47 language for the entire text span. */
  lang?: Lang;
  /** Surrounding default language; matching single-language spans can remain unwrapped when not mixed. */
  defaultLang?: Lang;
  as?: TextTag;
  className?: string;
  primary?: never;
  secondary?: never;
};

type PairedBilingualTextProps = {
  primary: string;
  secondary?: string | null;
  primaryLang?: Lang;
  secondaryLang?: Lang;
  primaryAs?: TextTag;
  secondaryAs?: TextTag;
  primaryClassName?: string;
  secondaryClassName?: string;
  separator?: ReactNode;
  text?: never;
};

export type BilingualTextProps = MixedBilingualTextProps | PairedBilingualTextProps;

function renderTag(
  tag: TextTag | undefined,
  content: string,
  lang?: Lang,
  className?: string,
) {
  if (!tag && !lang && !className) {
    return content;
  }
  const Tag = tag ?? 'span';
  return (
    <Tag lang={lang} className={className}>
      {content}
    </Tag>
  );
}

/**
 * Shared WCAG 2.2 SC 3.1.2 / Technique H58 helper for rendering bilingual text.
 * - Pass `text` for mixed-language or single-language strings (automatically wraps
 *   Devanagari runs in `<span lang="hi">` and Latin runs in `<span lang="en">`,
 *   leaving separators/punctuation unwrapped).
 * - Pass `primary` + optional `secondary` for paired bilingual labels such as
 *   chapter names or table cells, tagging the secondary text with the opposing language.
 */
export function BilingualText(props: BilingualTextProps) {
  if ('primary' in props && props.primary !== undefined) {
    const {
      primary,
      secondary,
      primaryLang,
      secondaryLang,
      primaryAs,
      secondaryAs,
      primaryClassName,
      secondaryClassName,
      separator,
    } = props;

    const resolvedSecondaryLang: Lang | undefined = secondary
      ? secondaryLang ??
        (primaryLang
          ? primaryLang === 'en'
            ? 'hi'
            : 'en'
          : hasDevanagari(secondary)
            ? 'hi'
            : 'en')
      : undefined;

    return (
      <>
        {renderTag(primaryAs, primary, undefined, primaryClassName)}
        {secondary ? (
          <>
            {separator}
            {renderTag(secondaryAs ?? 'span', secondary, resolvedSecondaryLang, secondaryClassName)}
          </>
        ) : null}
      </>
    );
  }

  const { text, lang, defaultLang, as, className } = props;
  if (!text) return null;

  if (lang) {
    const Tag = as ?? 'span';
    return (
      <Tag lang={lang} className={className}>
        {text}
      </Tag>
    );
  }

  const segments = splitBilingualSegments(text);
  const hasEn = segments.some((s) => s.lang === 'en');
  const hasHi = segments.some((s) => s.lang === 'hi');
  const isMixed = hasEn && hasHi;

  const nodes = segments.map((segment, index) => {
    if (!segment.lang) {
      return <Fragment key={index}>{segment.text}</Fragment>;
    }
    if (!isMixed && defaultLang && segment.lang === defaultLang) {
      return <Fragment key={index}>{segment.text}</Fragment>;
    }
    return (
      <span key={index} lang={segment.lang}>
        {segment.text}
      </span>
    );
  });

  if (as || className) {
    const Tag = as ?? 'span';
    return <Tag className={className}>{nodes}</Tag>;
  }

  return <>{nodes}</>;
}
