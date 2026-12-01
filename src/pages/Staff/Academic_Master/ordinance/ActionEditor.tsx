import { useId } from "react";
import { Trash2 } from "lucide-react";
import Input from "../../../../components/form/input/InputField";
import Checkbox from "../../../../components/form/input/Checkbox";
import MultiSelect from "../../../../components/form/MultiSelect";
import type { ActionDetail, RuleAction } from "../../../../services/OrdinanceService";
import GraceChartEditor from "../GraceChartEditor";
import { FieldSelect } from "./ui";
import {
  PARAM_TYPE_OPTIONS,
  UPGRADE_DEFAULT_POOL,
  parseTarget,
  usesDefaultUpgradePool,
  withCurrentValue,
} from "./ruleHelpers";
import type { Option } from "./ruleHelpers";

interface Props {
  action: RuleAction;
  index: number;
  actionOptions: Option[];
  actionDetails: ActionDetail[];
  /** Subject scopes + this college's head names. */
  targetBaseOptions: { value: string; text: string }[];
  error?: string;
  onChange: (field: keyof RuleAction, value: string | number | boolean | null) => void;
  onRemove: () => void;
}

/** One "what happens" card: the action, its limits, who it applies to, and advanced options. */
export default function ActionEditor({
  action,
  index,
  actionOptions,
  actionDetails,
  targetBaseOptions,
  error,
  onChange,
  onRemove,
}: Props) {
  const uid = useId();
  const isGrace = action.actionType === "AddGrace";
  const hasChart = isGrace && !!(action.graceChart && action.graceChart.trim());
  const help = actionDetails.find((d) => d.name === action.actionType)?.description;

  const targetOptions = [...targetBaseOptions];
  parseTarget(action.target).forEach((tok) => {
    if (!targetOptions.some((o) => o.value.toLowerCase() === tok.toLowerCase()))
      targetOptions.push({ value: tok, text: /^failing(heads|subjects)$/i.test(tok) ? "Failing heads/subjects" : tok });
  });

  const limitFields = [1, 2].map((n) => {
    const typeField = n === 1 ? "param1Type" : "param2Type";
    const valueField = n === 1 ? "param1Value" : "param2Value";
    const type = action[typeField];
    const val = action[valueField];
    const title = n === 1 ? "Limit per head/subject (first)" : "Limit per head/subject (second, optional)";
    return (
      <div key={n} className="space-y-2">
        <FieldSelect
          label={title}
          value={type}
          options={withCurrentValue(PARAM_TYPE_OPTIONS, type)}
          onChange={(v) => onChange(typeField, v)}
        />
        <Input
          id={`${uid}-p${n}`}
          label="Amount"
          type="number"
          value={val?.toString() ?? ""}
          onChange={(e) => onChange(valueField, parseFloat(e.target.value) || 0)}
        />
      </div>
    );
  });

  return (
    <li className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-white/[0.02]">
      <div className="flex items-start gap-3">
        <div className="grid flex-grow grid-cols-1 gap-3 md:grid-cols-2">
          <FieldSelect
            label={`Action ${index + 1}: what happens`}
            value={action.actionType}
            options={withCurrentValue(actionOptions, action.actionType)}
            onChange={(v) => onChange("actionType", v)}
            placeholder="Choose what happens…"
            hint={help}
          />
          <div>
            <span id={`${uid}-target`} className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Applies to
            </span>
            <div role="group" aria-labelledby={`${uid}-target`}>
              <MultiSelect
                label=""
                options={targetOptions}
                value={parseTarget(action.target)}
                onChange={(sel) => onChange("target", sel.join(", "))}
                placeholder="Every subject & head"
              />
            </div>
            <p className="mt-1 text-xs text-gray-500">Empty = every subject &amp; head. Pick subject scopes and/or head names.</p>
          </div>
        </div>
        <button
          type="button"
          aria-label={`Remove action ${index + 1}`}
          title="Remove this action"
          onClick={onRemove}
          className="mt-6 rounded p-2 text-red-500 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {action.actionType && (
        <fieldset className="mt-4 rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-transparent">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
            {isGrace ? "Grace marks" : "Limits"}
          </legend>

          {hasChart ? (
            <p className="mb-3 text-xs text-amber-700 dark:text-amber-400">
              The marks chart below decides the grace per head/subject, so the two limit fields are not used.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {limitFields}
              <div>
                <FieldSelect
                  label="If both limits are set, use"
                  value={action.calculationMode}
                  options={withCurrentValue(
                    [
                      { value: "MinOf", label: "the smaller" },
                      { value: "MaxOf", label: "the larger" },
                      { value: "Fixed", label: "only the first" },
                      ...(isGrace
                        ? []
                        : [
                            { value: "PercentOfSubject", label: "% of Subject" },
                            { value: "PercentOfAggregate", label: "% of Aggregate" },
                          ]),
                    ],
                    action.calculationMode,
                  )}
                  onChange={(v) => onChange("calculationMode", v)}
                />
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <Input
                id={`${uid}-total`}
                label="Total grace available (marks)"
                type="number"
                min="0"
                value={action.maxLimit?.toString() ?? ""}
                onChange={(e) => onChange("maxLimit", parseFloat(e.target.value) || 0)}
                hint={
                  usesDefaultUpgradePool(action)
                    ? `Left at 0, ${UPGRADE_DEFAULT_POOL} marks are used.`
                    : "The most marks given to one student in total. 0 = no total limit."
                }
              />
            </div>
            {isGrace && (
              <div>
                <Input
                  id={`${uid}-count`}
                  label="At most how many heads/subjects"
                  type="number"
                  min="0"
                  value={action.maxTargetCount ? action.maxTargetCount.toString() : ""}
                  onChange={(e) => onChange("maxTargetCount", parseInt(e.target.value) || 0)}
                  placeholder="No limit"
                  hint="Leave blank or 0 for no limit."
                />
              </div>
            )}
          </div>

          {isGrace && (
            <div className="mt-4 space-y-3">
              <div>
                <Checkbox
                  label="All or nothing: only if every failing head/subject then passes"
                  checked={!!action.allOrNothing}
                  onChange={(checked) => onChange("allOrNothing", checked)}
                />
                <p className="mt-1 text-xs text-gray-500">
                  If grace cannot make every failing head/subject pass, no grace is given at all.
                </p>
              </div>
              <GraceChartEditor value={action.graceChart} onChange={(next) => onChange("graceChart", next)} />
            </div>
          )}
        </fieldset>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer rounded text-xs font-medium text-gray-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 dark:text-gray-400">
          Advanced
        </summary>
        <div className="mt-2 max-w-md">
          <Input
            id={`${uid}-expr`}
            label="Formula (advanced)"
            value={action.expression || ""}
            onChange={(e) => onChange("expression", e.target.value)}
            placeholder="[SubjectOutOf] * 0.01"
          />
        </div>
      </details>

      {error && (
        <p role="alert" className="mt-2 text-xs text-error-500">
          {error}
        </p>
      )}
    </li>
  );
}
