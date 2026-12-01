import { ChevronLeft, Plus, Save } from "lucide-react";
import Input from "../../../../components/form/input/InputField";
import Alert from "../../../../components/ui/alert/Alert";
import type { Rule, RuleAction, RuleCondition, FactDetail, ActionDetail } from "../../../../services/OrdinanceService";
import ConditionRow from "./ConditionRow";
import ActionEditor from "./ActionEditor";
import { ActionButton, EditorSection, FieldSelect, ToggleSwitch } from "./ui";
import {
  MAX_RULE_NAME_LENGTH,
  SYMBOL_OPTIONS,
  buildRuleSummary,
  newAction,
  yesNoValue,
} from "./ruleHelpers";
import type { Option, RuleErrors } from "./ruleHelpers";

interface Props {
  rule: Rule;
  onChange: (rule: Rule) => void;
  factOptions: Option[];
  operatorOptions: Option[];
  actionOptions: Option[];
  factDetails: FactDetail[];
  actionDetails: ActionDetail[];
  targetBaseOptions: { value: string; text: string }[];
  /** Field-level problems from the last save attempt (null before the first attempt). */
  errors: RuleErrors | null;
  saving: boolean;
  dirty: boolean;
  alert: { variant: "success" | "warning" | "error"; title: string; message: string } | null;
  onDismissAlert: () => void;
  onSave: () => void;
  onBack: () => void;
}

/** The guided rule editor: name and symbol, who it applies to, what happens. */
export default function RuleEditor({
  rule,
  onChange,
  factOptions,
  operatorOptions,
  actionOptions,
  factDetails,
  actionDetails,
  targetBaseOptions,
  errors,
  saving,
  dirty,
  alert,
  onDismissAlert,
  onSave,
  onBack,
}: Props) {
  const setConditions = (conditions: RuleCondition[]) => onChange({ ...rule, conditions });
  const setActions = (actions: RuleAction[]) => onChange({ ...rule, actions });

  const updateCondition = (index: number, field: "operator" | "value", value: string) =>
    setConditions(rule.conditions.map((c, i) => (i === index ? { ...c, [field]: value } : c)));

  /** Picking a fact keeps the value only if it still makes sense for that kind of fact. */
  const changeFact = (index: number, factName: string) => {
    const kind = factDetails.find((d) => d.name === factName)?.valueKind;
    setConditions(
      rule.conditions.map((c, i) => {
        if (i !== index) return c;
        let value = c.value;
        if (kind === "yesno") value = ["1", "0"].includes(yesNoValue(value)) ? yesNoValue(value) : "";
        else if (kind && value && Number.isNaN(Number(value))) value = "";
        return { ...c, factName, value };
      }),
    );
  };

  const updateAction = (index: number, field: keyof RuleAction, value: string | number | boolean | null) =>
    setActions(rule.actions.map((a, i) => (i === index ? { ...a, [field]: value } : a)));

  const summary = buildRuleSummary(rule, { factDetails, actionDetails });

  return (
    <div className="mt-8 border-t pt-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ActionButton onClick={onBack} label="Back to the list of rules">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back
          </ActionButton>
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            {rule.ruleId ? "Edit rule" : "Create a new rule"}
          </h3>
          {dirty && <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Unsaved changes</span>}
        </div>
        <div className="flex items-center gap-3">
          {errors && errors.count > 0 && (
            <span role="status" className="text-sm text-error-500">
              {errors.count === 1 ? "1 thing needs fixing" : `${errors.count} things need fixing`} - see below.
            </span>
          )}
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-green-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600/60 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Saving…" : rule.ruleId ? "Update rule" : "Save rule"}
          </button>
        </div>
      </div>

      {alert && (
        <div className="mb-4">
          <Alert variant={alert.variant} title={alert.title} message={alert.message} onClose={onDismissAlert} />
        </div>
      )}

      <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4" aria-live="polite">
        <h4 className="mb-1 text-xs font-bold uppercase text-blue-600">In plain words</h4>
        <p className="font-medium text-blue-800">{summary}</p>
      </div>

      <EditorSection step={1} title="Name and symbol">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            id="rule-name"
            label="Rule name"
            value={rule.name}
            onChange={(e) => onChange({ ...rule, name: e.target.value })}
            maxLength={MAX_RULE_NAME_LENGTH}
            placeholder="e.g., Condonation for 1 Subject"
            error={!!errors?.name}
            hint={errors?.name}
          />
          <FieldSelect
            label="Symbol printed on the result"
            value={rule.ordinanceSymbol || ""}
            options={SYMBOL_OPTIONS}
            onChange={(v) => onChange({ ...rule, ordinanceSymbol: v })}
            placeholder="Choose a symbol…"
            error={errors?.symbol}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
          <ToggleSwitch label="Enabled" checked={rule.isEnabled} onChange={(v) => onChange({ ...rule, isEnabled: v })} />
          <div>
            <ToggleSwitch
              label="Stop checking later rules if this one applies"
              checked={rule.stopOnSuccess}
              onChange={(v) => onChange({ ...rule, stopOnSuccess: v })}
            />
            <p className="mt-1 pl-14 text-xs text-gray-500">
              Use this when the rules below should be skipped for a student who already got what they need here.
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Where this rule runs is set on the list of rules (Move up / Move down). New rules go to the end.
        </p>
      </EditorSection>

      <EditorSection
        step={2}
        title="Who does this apply to?"
        help="The rule applies to a student when all of these are true."
        action={
          <ActionButton
            onClick={() => setConditions([...rule.conditions, { factName: "", operator: "", value: "" }])}
            label="Add a condition"
          >
            <Plus className="h-3 w-3" aria-hidden="true" /> Add condition
          </ActionButton>
        }
      >
        {rule.conditions.length === 0 && <p className="py-2 text-sm text-gray-500">No conditions yet - add at least one.</p>}
        <ul className="space-y-3">
          {rule.conditions.map((cond, idx) => (
            <ConditionRow
              key={idx}
              condition={cond}
              index={idx}
              factOptions={factOptions}
              operatorOptions={operatorOptions}
              factDetails={factDetails}
              error={errors?.conditions[idx]}
              onFactChange={(f) => changeFact(idx, f)}
              onChange={(field, value) => updateCondition(idx, field, value)}
              onRemove={() => setConditions(rule.conditions.filter((_, i) => i !== idx))}
            />
          ))}
        </ul>
      </EditorSection>

      <EditorSection
        step={3}
        title="What happens?"
        help="Done in order, for each student the rule applies to."
        action={
          <ActionButton onClick={() => setActions([...rule.actions, newAction()])} label="Add an action">
            <Plus className="h-3 w-3" aria-hidden="true" /> Add action
          </ActionButton>
        }
      >
        {rule.actions.length === 0 && <p className="py-2 text-sm text-gray-500">No actions yet - add at least one.</p>}
        <ul className="space-y-4">
          {rule.actions.map((act, idx) => (
            <ActionEditor
              key={idx}
              action={act}
              index={idx}
              actionOptions={actionOptions}
              actionDetails={actionDetails}
              targetBaseOptions={targetBaseOptions}
              error={errors?.actions[idx]}
              onChange={(field, value) => updateAction(idx, field, value)}
              onRemove={() => setActions(rule.actions.filter((_, i) => i !== idx))}
            />
          ))}
        </ul>
      </EditorSection>

      {errors?.general && (
        <p role="alert" className="text-sm text-error-500">
          {errors.general}
        </p>
      )}
    </div>
  );
}
