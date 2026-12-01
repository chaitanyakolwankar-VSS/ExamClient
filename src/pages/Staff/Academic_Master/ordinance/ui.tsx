import { useId } from "react";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { Option } from "./ruleHelpers";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60";

/** Small text/icon button with a real accessible name and a visible keyboard focus ring. */
export function ActionButton({
  children,
  onClick,
  label,
  disabled,
  tone = "neutral",
  className = "",
  dataMove,
}: {
  children: ReactNode;
  onClick: () => void;
  /** Accessible name; needed when the button only shows an icon. */
  label?: string;
  disabled?: boolean;
  tone?: "neutral" | "blue" | "red" | "green";
  className?: string;
  dataMove?: string;
}) {
  const tones = {
    neutral: "border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5",
    blue: "border-blue-300 text-blue-800 hover:bg-blue-50 dark:border-blue-500/40 dark:text-blue-300 dark:hover:bg-blue-500/10",
    red: "border-red-300 text-red-800 hover:bg-red-50 dark:border-red-500/40 dark:text-red-300 dark:hover:bg-red-500/10",
    green: "border-green-300 text-green-800 hover:bg-green-50 dark:border-green-500/40 dark:text-green-300 dark:hover:bg-green-500/10",
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-move={dataMove}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 dark:bg-transparent ${tones[tone]} ${FOCUS} ${className}`}
    >
      {children}
    </button>
  );
}

/** Accessible on/off switch (role="switch") that works from the keyboard. */
export function ToggleSwitch({
  checked,
  onChange,
  label,
  disabled,
  showLabel = true,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  showLabel?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={showLabel ? undefined : label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-3 rounded-full text-sm font-medium text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-300 ${FOCUS}`}
    >
      <span
        aria-hidden="true"
        className={`relative inline-block h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-brand-500" : "bg-gray-300 dark:bg-white/20"}`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : "translate-x-0"}`}
        />
      </span>
      {showLabel && <span>{label}</span>}
    </button>
  );
}

/** A native drop-down with a visible label tied to it by id, plus optional hint/error text. */
export function FieldSelect({
  label,
  value,
  options,
  onChange,
  placeholder = "Choose…",
  hint,
  error,
  disabled,
  hideLabel,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  /** Keep the label for screen readers only (when the surrounding sentence already names the field). */
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className="w-full">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          onChange={(e) => onChange(e.target.value)}
          className={`h-11 w-full appearance-none rounded-lg border bg-transparent px-4 py-2.5 pr-10 text-sm text-gray-800 shadow-theme-xs focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-900 dark:text-white/90 ${error ? "border-error-500" : "border-gray-300 focus-visible:border-brand-300 dark:border-gray-700"}`}
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className={`mt-1 text-xs ${error ? "text-error-500" : "text-gray-500 dark:text-gray-400"}`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

/** A titled section of the rule editor. */
export function EditorSection({
  step,
  title,
  help,
  action,
  children,
}: {
  step: number;
  title: string;
  help?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mb-6 rounded-xl border border-gray-200 p-4 dark:border-gray-800" aria-label={title}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="flex items-center gap-2 text-base font-semibold text-gray-800 dark:text-white/90">
            <span
              aria-hidden="true"
              className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white"
            >
              {step}
            </span>
            {title}
          </h4>
          {help && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{help}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

