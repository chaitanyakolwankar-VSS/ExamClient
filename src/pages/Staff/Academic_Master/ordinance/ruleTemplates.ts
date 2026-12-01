import type { Rule, RuleAction, RuleCondition } from "../../../../services/OrdinanceService";

export type TemplateRule = Omit<Rule, "ruleId" | "ruleSetId" | "priority" | "isEnabled">;

export interface RuleTemplate {
  id: string;
  name: string;
  description: string;
  source: string;
  rules: TemplateRule[];
}

const STANDARD_CHART = JSON.stringify([
  { upTo: 50, marks: 2 },
  { upTo: 100, marks: 3 },
  { upTo: 150, marks: 4 },
  { upTo: 200, marks: 5 },
  { upTo: 250, marks: 6 },
  { upTo: 300, marks: 7 },
  { upTo: 350, marks: 8 },
  { upTo: 400, marks: 9 },
  { upTo: null, marks: 10 },
]);

const cond = (factName: string, operator: string, value: string): RuleCondition => ({ factName, operator, value });

const grace = (a: Partial<RuleAction>): RuleAction => ({
  actionType: "AddGrace",
  calculationMode: "Fixed",
  param1Type: "None",
  param1Value: 0,
  param2Type: "None",
  param2Value: 0,
  maxLimit: 0,
  expression: "",
  maxTargetCount: 0,
  target: "FailingHeads",
  allOrNothing: false,
  graceChart: null,
  ...a,
});

const rule = (name: string, symbol: string, conditions: RuleCondition[], actions: RuleAction[]): TemplateRule => ({
  name,
  stopOnSuccess: false,
  ordinanceSymbol: symbol,
  conditions,
  actions,
});

export const RULE_TEMPLATES: RuleTemplate[] = [
  {
    id: "autonomous-tiers",
    name: "Autonomous: @ grace in tiers (approved)",
    description:
      "Gives a student with one, two or three failing subjects or heads enough grace marks to pass them, with a fixed limit for each case. Grace is given only if it really makes every failing one pass. A student with a single failing head can also get condonation (*) of up to 1% of all marks, limited to 10% of that subject.",
    source: "Approved Autonomous ordinance, O.5045 condonation and the @ grace tiers.",
    rules: [
      rule("* Condonation (O.5045): 1 failing head/subject", "*",
        [cond("FailedHeadCount", "==", "1")],
        [grace({
          calculationMode: "MinOf", param1Type: "PercentOfAggregate", param1Value: 1,
          param2Type: "PercentOfSubject", param2Value: 10, maxLimit: 10, maxTargetCount: 1, allOrNothing: true,
        })]),
      rule("@ Grace: 3 failing", "@",
        [cond("FailedHeadCount", "==", "3")],
        [grace({ param1Type: "Value", param1Value: 2, maxLimit: 6, maxTargetCount: 3, allOrNothing: true })]),
      rule("@ Grace: 2 failing", "@",
        [cond("FailedHeadCount", "==", "2")],
        [grace({ param1Type: "Value", param1Value: 3, maxLimit: 6, maxTargetCount: 2, allOrNothing: true })]),
      rule("@ Grace: 1 failing", "@",
        [cond("FailedHeadCount", "==", "1")],
        [grace({ param1Type: "Value", param1Value: 3, maxLimit: 3, maxTargetCount: 1, allOrNothing: true })]),
    ],
  },
  {
    id: "mumbai-one-failing",
    name: "Mumbai University: one failing head (old GradeSphere style)",
    description:
      "For a student with exactly one failing head who is not absent and not appearing for ATKT: grace comes from the standard marks chart (more total marks, more grace), never more than 1% of all marks. The old system printed * for exam (ESE) heads and @ for other heads. This pack uses @ for all; staff can split it into two rules aimed at ESE heads and other heads if they want both symbols.",
    source: "Mumbai University Ordinances 5042 and 5045, as used by the old GradeSphere.",
    rules: [
      rule("@/* Grace O.5042/O.5045: 1 failing head", "@",
        [cond("FailedHeadCount", "==", "1"), cond("IsAbsent", "==", "0"), cond("IsATKT", "==", "0")],
        [grace({
          calculationMode: "MinOf", param1Type: "None", param1Value: 0,
          param2Type: "PercentOfAggregate", param2Value: 1, graceChart: STANDARD_CHART,
          maxLimit: 10, maxTargetCount: 1, allOrNothing: true,
        })]),
    ],
  },
  {
    id: "sixty-forty",
    name: "60/40: all failing subjects or none (old LTCE style)",
    description:
      "For a student who is not absent and not appearing for ATKT: grace from the standard marks chart, never more than 1% of all marks, shared across all failing subjects. Grace is given only if every failing subject passes with it; otherwise none is given. Set the total grace limit to 1% of the semester's total marks when you add this pack.",
    source: "Old LTCE 60/40 pattern grace.",
    rules: [
      rule("@ Grace: all failing subjects or none", "@",
        [cond("FailedHeadCount", ">=", "1"), cond("IsAbsent", "==", "0"), cond("IsATKT", "==", "0")],
        [grace({
          calculationMode: "MinOf", param2Type: "PercentOfAggregate", param2Value: 1,
          graceChart: STANDARD_CHART, maxLimit: 10, maxTargetCount: 0, allOrNothing: true,
        })]),
    ],
  },
  {
    id: "o229-quota",
    name: "O.229: NSS / NCC / Sports / DLLE",
    description:
      "For students with a quota (NSS, NCC, Sports, DLLE) in an even semester: up to 5% of the subject as grace in at most two failing heads, and 0.1 added to the SGPI when the student passes everything without using the quota grace.",
    source: "Ordinance O.229.",
    rules: [
      rule("# Quota grace", "#",
        [cond("HasQuota", "==", "1"), cond("IsEvenSemester", "==", "1"), cond("FailedHeadCount", ">=", "1")],
        [grace({ param1Type: "PercentOfSubject", param1Value: 5, maxLimit: 10, maxTargetCount: 2, allOrNothing: false })]),
      rule("# +0.1 SGPI when no quota grace used", "#",
        [cond("HasQuota", "==", "1"), cond("FailedHeadCount", "==", "0"),
         cond("QuotaGraceGivenCount", "==", "0"), cond("IsEvenSemester", "==", "1")],
        [{
          actionType: "AddBonusSGPI", calculationMode: "Fixed", param1Type: "Value", param1Value: 0.1,
          param2Type: "None", param2Value: 0, maxLimit: 10, expression: "", maxTargetCount: 0, target: "Subject",
          allOrNothing: false, graceChart: null,
        }]),
    ],
  },
  {
    id: "atkt-downgrade",
    name: "ATKT / Re-exam: lower the grade point by 1",
    description:
      "For ATKT and re-exam students, lowers the grade point by 1 (not below 4) for the subjects they carried forward or re-sat.",
    source: "Standard ATKT grade-point reduction.",
    rules: [
      rule("ATKT: grade point minus 1", "",
        [cond("IsATKT", "==", "1")],
        [{
          actionType: "DowngradeGP", calculationMode: "Fixed", param1Type: "Value", param1Value: 1,
          param2Type: "Value", param2Value: 4, maxLimit: 0, expression: "", maxTargetCount: 0, target: "Subject",
          allOrNothing: false, graceChart: null,
        }]),
    ],
  },
];

const FACT_LABELS: Record<string, string> = {
  FailedHeadCount: "the number of failing heads/subjects",
  IsAbsent: "the student is absent",
  HasQuota: "the student has a quota (NSS/NCC/Sports/DLLE)",
  IsEvenSemester: "it is an even semester",
  IsATKT: "the student is appearing for ATKT/re-exam",
  IsDyslexic: "the student is dyslexic",
  QuotaGraceGivenCount: "quota grace already given (count)",
  MarksNeededLargest: "marks needed by the largest shortfall",
};
const YES_NO_FACTS = new Set(["IsAbsent", "HasQuota", "IsEvenSemester", "IsATKT", "IsDyslexic"]);
const OP_WORDS: Record<string, string> = {
  "==": "is", "!=": "is not", ">=": "is at least", "<=": "is at most", ">": "is more than", "<": "is less than",
};

export const describeCondition = (c: RuleCondition): string => {
  const label = FACT_LABELS[c.factName] ?? c.factName;
  if (YES_NO_FACTS.has(c.factName) && (c.operator === "==" || c.operator === "!=")) {
    const yes = (c.value === "1") === (c.operator === "==");
    return yes ? label : `it is not the case that ${label}`;
  }
  return `${label} ${OP_WORDS[c.operator] ?? c.operator} ${c.value}`;
};

const limitText = (type: string, value: number | null): string => {
  const v = value ?? 0;
  if (type === "Value") return `${v} marks`;
  if (type === "PercentOfSubject") return `${v}% of the subject's marks`;
  if (type === "PercentOfAggregate") return `${v}% of all marks`;
  return "";
};

export const describeAction = (a: RuleAction): string => {
  if (a.actionType === "AddGrace") {
    const parts: string[] = [];
    const p1 = limitText(a.param1Type, a.param1Value);
    const p2 = limitText(a.param2Type, a.param2Value);
    if (a.graceChart) parts.push("the standard marks chart");
    if (p1) parts.push(p1);
    if (p2) parts.push(p2);
    let each = "grace marks";
    if (parts.length) {
      each = a.calculationMode === "MinOf" && parts.length > 1 ? `grace of the smaller of ${parts.join(" and ")}`
        : a.calculationMode === "MaxOf" && parts.length > 1 ? `grace of the larger of ${parts.join(" and ")}`
        : `grace of ${parts.join(" and ")}`;
    }
    const extras: string[] = [];
    if (a.maxTargetCount) extras.push(`in at most ${a.maxTargetCount} failing ${a.maxTargetCount === 1 ? "head" : "heads"}`);
    if (a.maxLimit) extras.push(`${a.maxLimit} marks in total at most`);
    if (a.allOrNothing) extras.push("only if every failing one then passes");
    return `Give ${each}${extras.length ? ", " + extras.join(", ") : ""}.`;
  }
  if (a.actionType === "AddBonusSGPI") return `Add ${a.param1Value ?? 0} to the SGPI.`;
  if (a.actionType === "DowngradeGP")
    return `Lower the grade point by ${a.param1Value ?? 0} (not below ${a.param2Value ?? 0}) for carried-forward or re-sat subjects.`;
  return a.actionType;
};
