'use client';

import { useId, type ReactNode } from 'react';

export interface FormFieldControlProps {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
  'aria-required'?: true;
}

export interface FieldErrorProps {
  id: string;
  message?: string | null;
  /**
   * Controls whether this inline error uses role="alert".
   * For multi-field forms, set alert={true} only on the first invalid field
   * so screen readers do not queue duplicate assertive announcements.
   */
  alert?: boolean;
  className?: string;
}

export interface FormFieldProps {
  label: ReactNode;
  id?: string;
  required?: boolean;
  error?: string | null;
  hint?: string | null;
  /**
   * Whether the inline FieldError should use role="alert". Defaults to true.
   */
  alert?: boolean;
  className?: string;
  labelClassName?: string;
  errorClassName?: string;
  hintClassName?: string;
  children: (controlProps: FormFieldControlProps) => ReactNode;
}

function joinClasses(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function FieldError({
  id,
  message,
  alert = true,
  className,
}: FieldErrorProps) {
  const text = message?.trim() ?? '';
  if (!text) return null;
  return (
    <p
      id={id}
      role={alert ? 'alert' : undefined}
      className={joinClasses('mt-1 text-xs font-medium text-rose-700', className)}
    >
      {text}
    </p>
  );
}

export function FormField({
  label,
  id,
  required = false,
  error,
  hint,
  alert = true,
  className,
  labelClassName,
  errorClassName,
  hintClassName,
  children,
}: FormFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorText = error?.trim() ?? '';
  const hintText = hint?.trim() ?? '';
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedByParts: string[] = [];
  if (hintText) describedByParts.push(hintId);
  if (errorText) describedByParts.push(errorId);
  const describedBy = describedByParts.length > 0 ? describedByParts.join(' ') : undefined;

  const controlProps: FormFieldControlProps = {
    id: inputId,
    ...(errorText ? { 'aria-invalid': true as const } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
    ...(required ? { 'aria-required': true as const } : {}),
  };

  return (
    <div className={joinClasses('min-w-0', className)}>
      <label htmlFor={inputId} className={joinClasses('block', labelClassName)}>
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-rose-600">
            *
          </span>
        )}
      </label>
      {children(controlProps)}
      {hintText && (
        <p id={hintId} className={joinClasses('mt-1 text-xs font-normal text-slate-600', hintClassName)}>
          {hintText}
        </p>
      )}
      <FieldError id={errorId} message={errorText} alert={alert} className={errorClassName} />
    </div>
  );
}
