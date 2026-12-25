'use client';

import { BilingualText } from '@/components/BilingualText';
import type { Lang } from '@/types/domain';

type SegmentedLangToggleProps = {
  mode?: 'segmented';
  lang: Lang;
  onChange: (lang: Lang) => void;
  ariaLabel: string;
  enLabel?: string;
  hiLabel?: string;
  enDisabled?: boolean;
  hiDisabled?: boolean;
  groupClassName?: string;
  buttonClassName?: string | ((language: Lang, active: boolean) => string);
  buttonIdPrefix?: string;
};

type SingleButtonLangToggleProps = {
  mode: 'toggle';
  id?: string;
  label: string;
  onToggle: () => void;
  disabled?: boolean;
  ariaPressed?: boolean;
  ariaLabel?: string;
  className?: string;
};

export type LangToggleProps = SegmentedLangToggleProps | SingleButtonLangToggleProps;

/**
 * Shared bilingual language switcher component compliant with WCAG 2.2 SC 3.1.2 (H58).
 * - `mode="segmented"` (default): renders a role="group" with explicit `<span lang="en">`
 *   and `<span lang="hi">` buttons (e.g. `EN` / `हिंदी` or `English` / `हिन्दी`).
 * - `mode="toggle"`: renders a single toggle button whose bilingual label (e.g. `EN / हिंदी`)
 *   is automatically segmented with `<BilingualText />`.
 */
export function LangToggle(props: LangToggleProps) {
  if (props.mode === 'toggle') {
    const { id, label, onToggle, disabled, ariaPressed, ariaLabel, className } = props;
    return (
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-pressed={ariaPressed}
        aria-label={ariaLabel}
        onClick={onToggle}
        className={className}
      >
        <BilingualText text={label} />
      </button>
    );
  }

  const {
    lang,
    onChange,
    ariaLabel,
    enLabel = 'English',
    hiLabel = 'हिन्दी',
    enDisabled = false,
    hiDisabled = false,
    groupClassName = 'grad-lang-seg',
    buttonClassName = 'grad-lang-opt',
    buttonIdPrefix,
  } = props;

  const options: ReadonlyArray<{
    code: Lang;
    label: string;
    disabled: boolean;
  }> = [
    { code: 'en', label: enLabel, disabled: enDisabled },
    { code: 'hi', label: hiLabel, disabled: hiDisabled },
  ];

  return (
    <div className={groupClassName} role="group" aria-label={ariaLabel}>
      {options.map(({ code, label, disabled }) => {
        const active = lang === code;
        const resolvedClassName =
          typeof buttonClassName === 'function'
            ? buttonClassName(code, active)
            : buttonClassName;

        return (
          <button
            key={code}
            id={buttonIdPrefix ? `${buttonIdPrefix}-${code}` : undefined}
            type="button"
            className={resolvedClassName}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(code)}
          >
            <BilingualText text={label} lang={code} />
          </button>
        );
      })}
    </div>
  );
}
