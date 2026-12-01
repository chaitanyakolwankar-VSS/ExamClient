import { useId } from "react";
import { Trash2 } from "lucide-react";
import Input from "../../../../components/form/input/InputField";
import type { FactDetail, RuleCondition } from "../../../../services/OrdinanceService";
import { FieldSelect } from "./ui";
import { VALUE_UNITS, YES_NO_OPTIONS, withCurrentValue, yesNoValue } from "./ruleHelpers";
import type { Option } from "./ruleHelpers";

interface Props {
  condition: RuleCondition;
  index: number;
  factOptions: Option[];
  operatorOptions: Option[];
  factDetails: FactDetail[];
  error?: string;
  onFactChange: (factName: string) => void;
  onChange: (field: "operator" | "value", value: string) => void;
  onRemove: () => void;
}

/** One condition written as a sentence: [fact] [is / at least / ...] [value + unit]. */
export default function ConditionRow({
  condition,
  index,
  factOptions,
  operatorOptions,
  factDetails,
  error,
  onFactChange,
  onChange,
  onRemove,
}: Props) {
  const valueId = useId();
  const detail = factDetails.find((d) => d.name === condition.factName);
  const kind = detail?.valueKind;
  const numeric = kind === "count" || kind === "marks" || kind === "percent" || kind === "number";

  return (
    <li className="rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-transparent">
      <div className="flex items-start gap-3">
        <span className="mt-3 w-6 shrink-0 text-xs font-semibold text-gray-500">
          {index === 0 ? "If" : "And"}
        </span>
        <div className="grid flex-grow grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_1.2fr]">
          <FieldSelect
            label={`Condition ${index + 1}: what to check`}
            value={condition.factName}
            options={withCurrentValue(factOptions, condition.factName)}
            onChange={onFactChange}
            placeholder="Choose what to check…"
          />
          <FieldSelect
            label={`Condition ${index + 1}: comparison`}
            value={condition.operator}
            options={withCurrentValue(operatorOptions, condition.operator)}
            onChange={(v) => onChange("operator", v)}
            placeholder="Compare…"
          />
          <div>
            {kind === "yesno" ? (
              <FieldSelect
                label={`Condition ${index + 1}: value`}
                value={yesNoValue(condition.value)}
                options={withCurrentValue(YES_NO_OPTIONS, yesNoValue(condition.value))}
                onChange={(v) => onChange("value", v)}
                placeholder="Yes or No"
              />
            ) : (
              <div className="flex items-center gap-2">
                <Input
                  id={valueId}
                  label="Value"
                  type={numeric ? "number" : "text"}
                  value={condition.value}
                  onChange={(e) => onChange("value", e.target.value)}
                  maxLength={numeric ? undefined : 100}
                  error={!!error && !condition.value.trim()}
                />
                {kind && VALUE_UNITS[kind] && (
                  <span className="whitespace-nowrap text-xs text-gray-500">{VALUE_UNITS[kind]}</span>
                )}
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          aria-label={`Remove condition ${index + 1}`}
          title="Remove this condition"
          onClick={onRemove}
          className="mt-2 rounded p-2 text-red-500 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {detail?.description && <p className="mt-2 pl-9 text-xs text-gray-500 dark:text-gray-400">{detail.description}</p>}
      {error && (
        <p role="alert" className="mt-1 pl-9 text-xs text-error-500">
          {error}
        </p>
      )}
    </li>
  );
}
