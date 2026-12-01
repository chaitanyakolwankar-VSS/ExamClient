import type { Rule, RuleAction, FactDetail, ActionDetail } from "../../../../services/OrdinanceService";

export interface Option {
  value: string;
  label: string;
}

/** Fact / action labels from the engine metadata, used to write rules in plain words. */
export interface RuleMetadata {
  factDetails: FactDetail[];
  actionDetails: ActionDetail[];
}

export const MAX_RULE_NAME_LENGTH = 100;

/**
 * Names are plain text (React escapes them), so ordinary punctuation is fine. Only angle
 * brackets are refused, and the user is told so rather than having characters silently dropped.
 */
export const nameCharsProblem = (value: string): string | null =>
  /[<>]/.test(value) ? "Please remove the < and > characters." : null;

/** Word-form operators used by the seed scripts -> the symbol form the editor offers. */
const OPERATOR_ALIASES: Record<string, string> = {
  equals: "==",
  notequals: "!=",
  greaterthan: ">",
  greaterorequal: ">=",
  greaterthanorequal: ">=",
  lessthan: "<",
  lessorequal: "<=",
  lessthanorequal: "<=",
};

export const normalizeOperator = (operator: string | undefined) =>
  OPERATOR_ALIASES[(operator || "").toLowerCase()] ?? operator ?? "";

/** Operators shown in words; the stored value stays the symbol the API accepts. */
export const OPERATOR_WORDS: Record<string, string> = {
  "==": "is",
  "!=": "is not",
  ">=": "is at least",
  "<=": "is at most",
  ">": "is more than",
  "<": "is less than",
};
export const operatorWord = (op: string) => OPERATOR_WORDS[normalizeOperator(op)] ?? op;

export const VALUE_UNITS: Record<string, string> = {
  count: "heads/subjects",
  marks: "marks",
  percent: "%",
};

export const YES_NO_OPTIONS: Option[] = [
  { value: "1", label: "Yes" },
  { value: "0", label: "No" },
];

/** Stored yes/no values may be 1/0 or true/false; show them as the Yes/No option. */
export const yesNoValue = (v: string | undefined) => {
  const t = (v ?? "").trim().toLowerCase();
  if (t === "1" || t === "true" || t === "yes") return "1";
  if (t === "0" || t === "false" || t === "no") return "0";
  return v ?? "";
};

export const PARAM_TYPE_OPTIONS: Option[] = [
  { value: "None", label: "None" },
  { value: "Value", label: "Marks" },
  { value: "PercentOfSubject", label: "% of the subject's marks" },
  { value: "PercentOfAggregate", label: "% of all marks" },
];

export const SYMBOL_OPTIONS: Option[] = [
  { value: "", label: "None" },
  { value: "*", label: "Condonation (*)" },
  { value: "@", label: "Grace (@)" },
  { value: "#", label: "Quota (#)" },
  { value: "^", label: "^ (Resolution)" },
  { value: "!", label: "! (50% Grace)" },
  { value: "~", label: "Dyslexia (~)" },
];

/**
 * Keeps a stored value selectable when it is not one of the built-in options (e.g. the
 * "GraceChart" param type used by the ordinance seed). Without this the select falls back
 * to its first option and saving silently rewrites the rule.
 */
export const withCurrentValue = (options: Option[], value: string | undefined): Option[] =>
  value && !options.some((option) => option.value === value)
    ? [...options, { value, label: value }]
    : options;

/** UpgradeGrade with no % (param 1), marks (param 2) or Max Limit spends a default pool on the API (UpgradeGradeHandler). */
export const UPGRADE_DEFAULT_POOL = 10;
export const usesDefaultUpgradePool = (
  a: Pick<RuleAction, "actionType" | "param1Value" | "param2Value" | "maxLimit">,
) =>
  a.actionType === "UpgradeGrade" &&
  !((a.param1Value ?? 0) > 0) &&
  !((a.param2Value ?? 0) > 0) &&
  !((a.maxLimit ?? 0) > 0);

export const parseTarget = (target?: string) =>
  (target ?? "").split(",").map((t) => t.trim()).filter(Boolean);

export const newAction = (): RuleAction => ({
  actionType: "",
  calculationMode: "MinOf",
  param1Type: "None",
  param1Value: 0,
  param2Type: "None",
  param2Value: 0,
  maxLimit: 0,
  maxTargetCount: 0,
  allOrNothing: false,
  graceChart: null,
  target: "FailingSubjects",
});

export const newRule = (ruleSetId: string, priority: number): Rule => ({
  ruleSetId,
  name: "",
  priority,
  isEnabled: true,
  stopOnSuccess: false,
  ordinanceSymbol: "",
  conditions: [{ factName: "", operator: "", value: "" }],
  actions: [newAction()],
});

/** Rules in the order the engine runs them: by priority, then by name. */
export const sortRules = (rules: Rule[]): Rule[] =>
  [...rules].sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));

/** A copy of a rule that can be edited/saved without touching the original (seed word-form operators become symbols). */
export const cloneRuleForEdit = (rule: Rule): Rule => {
  const copy: Rule = JSON.parse(JSON.stringify(rule));
  // The editor only offers symbol operators; a stored word form would otherwise display as
  // the first option and silently change the rule when saved.
  copy.conditions = (copy.conditions || []).map((cond) => ({
    ...cond,
    operator: normalizeOperator(cond.operator),
  }));
  return copy;
};

/** The plain sentence describing a rule, e.g. "If Failed heads is at most 1 -> Give grace marks: up to 5 marks per head/subject." */
/** The action's scope in words; null for the usual "failing heads/subjects", which the sentence already implies. */
const TARGET_WORDS: Record<string, string> = {
  FAILINGHEADS: "",
  FAILINGSUBJECTS: "",
  FAILEDSUBJECTS: "",
  ALL: "on any head/subject",
  ALLSUBJECTS: "on any head/subject",
  SUBJECT: "on re-sat subjects",
  SUBJECTS: "on any head/subject",
  PASSINGSUBJECTS: "on passed subjects",
  ABSENTSUBJECTS: "on absent subjects",
  ABSENT: "on absent subjects",
  NOTATTEMPTED: "on subjects not attempted",
};
const targetWords = (target?: string | null): string | null => {
  if (!target || !target.trim()) return null;
  const parts = target.split(",").map((t) => t.trim()).filter(Boolean);
  const words = parts.map((p) => {
    const key = p.replace(/[^a-z0-9]/gi, "").toUpperCase();
    return key in TARGET_WORDS ? TARGET_WORDS[key] : `${p} heads`;
  }).filter(Boolean);
  return words.length ? `only ${words.join(", ")}`.replace("only on", "on") : null;
};

export const buildRuleSummary = (rule: Rule, meta: RuleMetadata): string => {
  if (rule.conditions.length === 0 && rule.actions.length === 0) {
    return "Start by adding conditions and actions.";
  }

  const factLabel = (name: string) => meta.factDetails.find((d) => d.name === name)?.label || name;
  const actionLabel = (name: string) => meta.actionDetails.find((d) => d.name === name)?.label || name;

  const condStrings = rule.conditions.map((c) => {
    if (!c.factName || !c.operator || !c.value) return "...";
    const kind = meta.factDetails.find((d) => d.name === c.factName)?.valueKind;
    const value =
      kind === "yesno"
        ? yesNoValue(c.value) === "1"
          ? "Yes"
          : yesNoValue(c.value) === "0"
            ? "No"
            : c.value
        : c.value;
    return `${factLabel(c.factName)} ${operatorWord(c.operator)} ${value}`;
  });

  const limitText = (type: string, value: number | null) => {
    if (type === "None" || !type) return null;
    const v = value ?? 0;
    if (type === "Value") return `${v} marks`;
    if (type === "PercentOfSubject") return `${v}% of the subject's marks`;
    if (type === "PercentOfAggregate") return `${v}% of all marks`;
    return `${type} ${v}`;
  };

  const actStrings = rule.actions.map((a) => {
    if (!a.actionType) return "...";
    const parts: string[] = [];
    if (a.actionType === "AddBonusSGPI") {
      parts.push(`add ${a.param1Value ?? 0} to the SGPI${(a.maxLimit ?? 0) > 0 ? ` (never above ${a.maxLimit})` : ""}`);
      return `${actionLabel(a.actionType)}: ${parts.join(", ")}`;
    }
    if (a.actionType === "AddGrace" && a.graceChart && a.graceChart.trim()) {
      parts.push("by the subject-marks chart");
    } else if (a.expression && a.expression.trim()) {
      parts.push("by a formula (see Advanced)");
    } else {
      const l1 = limitText(a.param1Type, a.param1Value);
      const l2 = limitText(a.param2Type, a.param2Value);
      if (l1 && l2 && a.calculationMode === "MinOf") parts.push(`up to the smaller of ${l1} and ${l2} per head/subject`);
      else if (l1 && l2 && a.calculationMode === "MaxOf") parts.push(`up to the larger of ${l1} and ${l2} per head/subject`);
      else if (l1) parts.push(`up to ${l1} per head/subject`);
      else if (l2) parts.push(`up to ${l2} per head/subject`);
    }
    if ((a.maxLimit ?? 0) > 0) parts.push(`${a.maxLimit} in total`);
    else if (usesDefaultUpgradePool(a)) parts.push(`${UPGRADE_DEFAULT_POOL} in total (default)`);
    if ((a.maxTargetCount ?? 0) > 0) parts.push(`at most ${a.maxTargetCount} head${a.maxTargetCount === 1 ? "" : "s"}/subject${a.maxTargetCount === 1 ? "" : "s"}`);
    if (a.allOrNothing) parts.push("all or nothing");
    const target = targetWords(a.target);
    if (target) parts.push(target);
    return `${actionLabel(a.actionType)}${parts.length ? ": " + parts.join(", ") : ""}`;
  });

  const symbol = rule.ordinanceSymbol ? `, symbol ${rule.ordinanceSymbol}` : "";
  const ifText = condStrings.length > 0 ? `If ${condStrings.join(" and ")}` : "If (no conditions yet)";
  const thenText = actStrings.length > 0 ? actStrings.join("; ") : "(no actions yet)";

  return `${ifText} → ${thenText}${symbol}.`;
};

export interface RuleErrors {
  name?: string;
  symbol?: string;
  conditions: Record<number, string>;
  actions: Record<number, string>;
  general?: string;
  count: number;
}

/** Checks a rule before saving; the messages are shown next to the field they are about. */
export const validateRule = (rule: Rule): RuleErrors => {
  const errors: RuleErrors = { conditions: {}, actions: {}, count: 0 };
  const nameBad = !rule.name.trim() ? "Give the rule a name." : nameCharsProblem(rule.name);
  if (nameBad) errors.name = nameBad;
  if (!rule.ordinanceSymbol) errors.symbol = "Choose the symbol printed on the result for this rule.";
  if (rule.conditions.length === 0) errors.general = "Add at least one condition (who this rule applies to).";
  else if (rule.actions.length === 0) errors.general = "Add at least one action (what happens).";
  rule.conditions.forEach((c, i) => {
    if (!c.factName || !c.operator || !c.value.trim()) errors.conditions[i] = "Fill in the fact, the comparison and the value.";
  });
  rule.actions.forEach((a, i) => {
    if (!a.actionType) errors.actions[i] = "Choose what happens.";
    else if (!a.calculationMode || !a.target) errors.actions[i] = "Choose how the limits combine and who it applies to.";
  });
  errors.count =
    (errors.name ? 1 : 0) +
    (errors.symbol ? 1 : 0) +
    (errors.general ? 1 : 0) +
    Object.keys(errors.conditions).length +
    Object.keys(errors.actions).length;
  return errors;
};
