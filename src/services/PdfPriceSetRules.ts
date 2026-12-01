export type CurriculumType = string;
export type ProgramLevel = string;
export type ExamHours = string;
export type CreditTier = "upTo2" | "over2";

export const DEFAULT_CURRICULUMS: string[] = ["Non-NEP", "NEP"];
export const DEFAULT_PROGRAM_LEVELS: string[] = ["UG", "PG", "PET", "PhD"];
export const DEFAULT_EXAM_HOURS: Array<{ id: string; label: string }> = [
  { id: "3h", label: "3 Hrs" },
  { id: "2.5h", label: "2.5 Hrs" },
  { id: "2h", label: "2 Hrs" },
  { id: "1h", label: "1 Hr" },
];

export type BillingRoleKey =
  | "chief_conductor"
  | "joint_chief_conductor"
  | "senior_supervisor"
  | "understudy_supervisor"
  | "junior_supervisor"
  | "paper_setter"
  | "internal_examiner"
  | "external_examiner"
  | "moderator"
  | "revaluation"
  | "expert_assistant"
  | "lab_assistant"
  | "lab_attendant"
  | "clerk_accountant"
  | "peon_waterman"
  | "bell_boy_allied";

export interface RoleDefinition {
  key: BillingRoleKey | string;
  label: string;
  shortLabel: string;
  group: "supervision" | "evaluation" | "support";
  unit: string;
  pdfRef: string;
  isCustom?: boolean;
}

export interface CustomBillingRole {
  id: string;
  label: string;
  shortLabel?: string;
  category: "teaching" | "non_teaching";
  unit: string;
  nepRate: number;
  nonNepRate: number;
  ratesByCurriculum?: Record<string, number>;
}

export interface SubjectEvalRates {
  theoryBooks: number;
  twRate: number;
  practicalRate: number;
  oralRate: number;
  projectOralRate: number;
  meRate: number;
  ttRate: number;
}

export const PDF_ROLE_DEFINITIONS: RoleDefinition[] = [
  { key: "chief_conductor", label: "Chief Conductor", shortLabel: "Chief Cond.", group: "supervision", unit: "session", pdfRef: "3.1 A" },
  { key: "joint_chief_conductor", label: "Joint Chief Conductor", shortLabel: "Jt. Chief", group: "supervision", unit: "session", pdfRef: "3.1 A" },
  { key: "senior_supervisor", label: "Senior Supervisor", shortLabel: "Sr. Sup", group: "supervision", unit: "session", pdfRef: "3.1 A" },
  { key: "understudy_supervisor", label: "Understudy Supervisor", shortLabel: "Understudy", group: "supervision", unit: "session", pdfRef: "3.1 A" },
  { key: "junior_supervisor", label: "Junior Supervisor", shortLabel: "Jr. Sup", group: "supervision", unit: "session", pdfRef: "3.1 A" },
  { key: "paper_setter", label: "Paper Setter", shortLabel: "Paper Setter", group: "evaluation", unit: "paper", pdfRef: "3.1 B/C" },
  { key: "internal_examiner", label: "Internal Examiner", shortLabel: "Internal", group: "evaluation", unit: "A/b or student", pdfRef: "3.1 E/F, 3.8" },
  { key: "external_examiner", label: "External Examiner", shortLabel: "External", group: "evaluation", unit: "A/b or student", pdfRef: "3.1 E/F, 3.8" },
  { key: "moderator", label: "Moderator", shortLabel: "Moderator", group: "evaluation", unit: "A/b", pdfRef: "3.1 E/F" },
  { key: "revaluation", label: "Revaluation", shortLabel: "Reval", group: "evaluation", unit: "A/b", pdfRef: "3.1 G" },
  { key: "expert_assistant", label: "Expert Assistant (Lab)", shortLabel: "Expert Asst", group: "support", unit: "day", pdfRef: "3.8 J" },
  { key: "lab_assistant", label: "Laboratory Assistant", shortLabel: "Lab Asst", group: "support", unit: "day", pdfRef: "3.8 J" },
  { key: "lab_attendant", label: "Lab Attendant", shortLabel: "Attendant", group: "support", unit: "day", pdfRef: "3.8 J" },
  { key: "clerk_accountant", label: "Clerk / Accountant", shortLabel: "Clerk", group: "support", unit: "day", pdfRef: "3.10" },
  { key: "peon_waterman", label: "Peon / Water-man", shortLabel: "Peon / Water", group: "support", unit: "session", pdfRef: "3.1 A" },
  { key: "bell_boy_allied", label: "Bell-boy / Watchman / Allied", shortLabel: "Bell-boy / Allied", group: "support", unit: "session", pdfRef: "3.1 A" },
];

export interface ConductHourRates {
  threeHrs: number;
  twoHrs: number;
  oneHr: number;
}

export interface PdfPriceSetRules {
  conductByHours: {
    chief_conductor: ConductHourRates;
    joint_chief_conductor: ConductHourRates;
    senior_supervisor: ConductHourRates;
    understudy_supervisor: ConductHourRates;
    junior_supervisor: ConductHourRates;
    clerk_accountant: ConductHourRates;
    peon_waterman: ConductHourRates;
    bell_boy_allied: ConductHourRates;
  };
  nepConductByHours?: {
    chief_conductor: ConductHourRates;
    joint_chief_conductor: ConductHourRates;
    senior_supervisor: ConductHourRates;
    understudy_supervisor: ConductHourRates;
    junior_supervisor: ConductHourRates;
    clerk_accountant: ConductHourRates;
    peon_waterman: ConductHourRates;
    bell_boy_allied: ConductHourRates;
  };
  nep: {
    paperSetting: {
      upTo2CrInt: number;
      upTo2CrExt: number;
      over2CrInt: number;
      over2CrExt: number;
      pet: number;
      translationUpTo2CrInt: number;
      translationUpTo2CrExt: number;
      translationOver2CrInt: number;
      translationOver2CrExt: number;
      proofUpTo2CrInt: number;
      proofUpTo2CrExt: number;
      proofOver2CrInt: number;
      proofOver2CrExt: number;
      modelAnswerUpTo2CrInt: number;
      modelAnswerUpTo2CrExt: number;
      modelAnswerOver2CrInt: number;
      modelAnswerOver2CrExt: number;
    };
    assessment: {
      ug2CrInt: number;
      ug2CrExt: number;
      ugOver2CrInt: number;
      ugOver2CrExt: number;
      pg2CrInt: number;
      pg2CrExt: number;
      pgOver2CrInt: number;
      pgOver2CrExt: number;
    };
    moderation: {
      ug2CrInt: number;
      ug2CrExt: number;
      ugOver2CrInt: number;
      ugOver2CrExt: number;
      pg2CrInt: number;
      pg2CrExt: number;
      pgOver2CrInt: number;
      pgOver2CrExt: number;
    };
    revaluation: {
      ugOver2CrInt: number;
      ugOver2CrExt: number;
      pg2CrExt: number;
      pgOver2CrExt: number;
    };
    projectViva2Cr: number;
    projectVivaOver2Cr: number;
  };
  nonNep: {
    paperSettingUgPg: number;
    paperSettingPet: number;
    translationUgPg: number;
    proofUgPg: number;
    modelAnswerUgPg: number;
    ugAssessment: { m100_3h: number; m75_80_3h: number; m75_80_2_5h: number; m40_60_2h: number };
    ugModeration: { m100_3h: number; m75_80_3h: number; m75_80_2_5h: number; m40_60_2h: number };
    pgAssessment: { m100_3h: number; m75_80_3h: number; m75_80_2_5h: number; m40_60_2h: number };
    pgModeration: { m100_3h: number; m75_80_3h: number; m75_80_2_5h: number; m40_60_2h: number };
    capAllowance: number;
    capMinAb_3h: number;
    capMinAb_2_5h: number;
    capMinAb_2h: number;
    internalAssessment: number;
    revaluation: number;
    projectVivaEach: number;
  };
  pharmacy: {
    practicalOralFySyTyInt: number;
    practicalOralFySyTyExt: number;
    practicalOralFinalUgInt: number;
    practicalOralFinalUgExt: number;
    practicalOralPgInt: number;
    practicalOralPgExt: number;
    dissertationAssessmentInt: number;
    dissertationAssessmentExt: number;
    dissertationVivaInt: number;
    dissertationVivaExt: number;
    mpharmThesisVivaInt: number;
    mpharmThesisVivaExt: number;
  };
  labSupport: {
    expertAssistant: number;
    laboratoryAssistant: number;
    attendant: number;
    peon: number;
  };
  allowances: {
    localTravel: number;
    meetingAllowance: number;
    capOfflineDirector: number;
    capOfflineCoordinator: number;
    capOfflineClerk: number;
    capOfflinePeon: number;
    capOfflineContingency: number;
    capOnlineDirector: number;
    capOnlineItCoordinator: number;
    capOnlineAttendant: number;
    depdsPrincipal: number;
    depdsItCoordinator: number;
    depdsPeon: number;
    depdsPrinting: number;
  };
  subjectEvalNonNep?: SubjectEvalRates;
  subjectEvalNep?: SubjectEvalRates;
  subjectEvalByCurriculumHours?: Partial<
    Record<CurriculumType, Partial<Record<ExamHours, Partial<SubjectEvalRates>>>>
  >;
  subjectEvalByCurriculumLevelHours?: Record<
    string,
    Record<string, Record<string, Partial<SubjectEvalRates>>>
  >;
  conductRatesByKey?: Record<
    string,
    Record<string, Record<string, Record<string, number>>>
  >;
  evalMatrixByCurriculumLevelHours?: Record<
    string,
    Record<
      string,
      Record<
        string,
        {
          assessment?: number;
          moderation?: number;
          paperSetting?: number;
          revaluation?: number;
        }
      >
    >
  >;
  pharmacyByCurriculumHours?: Partial<
    Record<
      CurriculumType,
      Partial<
        Record<
          ExamHours,
          {
            pharmacy?: Partial<PdfPriceSetRules["pharmacy"]>;
            labSupport?: Partial<PdfPriceSetRules["labSupport"]>;
            allowances?: Partial<PdfPriceSetRules["allowances"]>;
          }
        >
      >
    >
  >;
  pharmacyByCurriculumLevelHours?: Record<
    string,
    Record<
      string,
      Record<
        string,
        {
          pharmacy?: Partial<PdfPriceSetRules["pharmacy"]>;
          labSupport?: Partial<PdfPriceSetRules["labSupport"]>;
          allowances?: Partial<PdfPriceSetRules["allowances"]>;
        }
      >
    >
  >;
  customCurriculums?: string[];
  customHours?: Array<{ id: string; label: string }>;
  customLevels?: string[];
  hiddenCurriculums?: string[];
  hiddenHours?: string[];
  hiddenLevels?: string[];
  customRoles?: CustomBillingRole[];
}

export function getCurriculumOptions(rules?: PdfPriceSetRules | null): string[] {
  const hidden = new Set((rules?.hiddenCurriculums || []).map((c) => c.trim()));
  const extra = (rules?.customCurriculums || []).map((c) => c.trim()).filter(Boolean);
  const res = Array.from(new Set([...DEFAULT_CURRICULUMS, ...extra])).filter((c) => !hidden.has(c));
  return res.length > 0 ? res : ["Non-NEP"];
}

export function getProgramLevelOptions(rules?: PdfPriceSetRules | null): string[] {
  const hidden = new Set((rules?.hiddenLevels || []).map((l) => l.trim()));
  const extra = (rules?.customLevels || []).map((l) => l.trim()).filter(Boolean);
  const res = Array.from(new Set([...DEFAULT_PROGRAM_LEVELS, ...extra])).filter((l) => !hidden.has(l));
  return res.length > 0 ? res : ["UG"];
}

export function getExamHourOptions(rules?: PdfPriceSetRules | null): Array<{ id: string; label: string }> {
  const hidden = new Set((rules?.hiddenHours || []).map((h) => h.trim()));
  const map = new Map<string, { id: string; label: string }>();
  for (const h of DEFAULT_EXAM_HOURS) {
    if (!hidden.has(h.id)) map.set(h.id, h);
  }
  for (const h of rules?.customHours || []) {
    const id = h?.id?.trim();
    if (id && !hidden.has(id)) map.set(id, { id, label: h.label?.trim() || id });
  }
  const res = Array.from(map.values());
  return res.length > 0 ? res : [{ id: "3h", label: "3 Hrs" }];
}

export const DEFAULT_PDF_RULES: PdfPriceSetRules = {
  conductByHours: {
    chief_conductor: { threeHrs: 220, twoHrs: 147, oneHr: 73 },
    joint_chief_conductor: { threeHrs: 165, twoHrs: 110, oneHr: 55 },
    senior_supervisor: { threeHrs: 165, twoHrs: 110, oneHr: 55 },
    understudy_supervisor: { threeHrs: 115, twoHrs: 110, oneHr: 38 },
    junior_supervisor: { threeHrs: 115, twoHrs: 77, oneHr: 38 },
    clerk_accountant: { threeHrs: 165, twoHrs: 110, oneHr: 55 },
    peon_waterman: { threeHrs: 44, twoHrs: 29, oneHr: 15 },
    bell_boy_allied: { threeHrs: 33, twoHrs: 22, oneHr: 11 },
  },
  nepConductByHours: {
    chief_conductor: { threeHrs: 220, twoHrs: 147, oneHr: 73 },
    joint_chief_conductor: { threeHrs: 165, twoHrs: 110, oneHr: 55 },
    senior_supervisor: { threeHrs: 165, twoHrs: 110, oneHr: 55 },
    understudy_supervisor: { threeHrs: 115, twoHrs: 110, oneHr: 38 },
    junior_supervisor: { threeHrs: 115, twoHrs: 77, oneHr: 38 },
    clerk_accountant: { threeHrs: 165, twoHrs: 110, oneHr: 55 },
    peon_waterman: { threeHrs: 44, twoHrs: 29, oneHr: 15 },
    bell_boy_allied: { threeHrs: 33, twoHrs: 22, oneHr: 11 },
  },
  nep: {
    paperSetting: {
      upTo2CrInt: 88,
      upTo2CrExt: 132,
      over2CrInt: 176,
      over2CrExt: 264,
      pet: 550,
      translationUpTo2CrInt: 55,
      translationUpTo2CrExt: 83,
      translationOver2CrInt: 110,
      translationOver2CrExt: 165,
      proofUpTo2CrInt: 22,
      proofUpTo2CrExt: 33,
      proofOver2CrInt: 44,
      proofOver2CrExt: 66,
      modelAnswerUpTo2CrInt: 66,
      modelAnswerUpTo2CrExt: 99,
      modelAnswerOver2CrInt: 132,
      modelAnswerOver2CrExt: 198,
    },
    assessment: {
      ug2CrInt: 4,
      ug2CrExt: 5,
      ugOver2CrInt: 7,
      ugOver2CrExt: 11,
      pg2CrInt: 4,
      pg2CrExt: 7,
      pgOver2CrInt: 9,
      pgOver2CrExt: 13,
    },
    moderation: {
      ug2CrInt: 4,
      ug2CrExt: 7,
      ugOver2CrInt: 9,
      ugOver2CrExt: 13,
      pg2CrInt: 5,
      pg2CrExt: 8,
      pgOver2CrInt: 11,
      pgOver2CrExt: 16,
    },
    revaluation: {
      ugOver2CrInt: 7,
      ugOver2CrExt: 13,
      pg2CrExt: 8,
      pgOver2CrExt: 16,
    },
    projectViva2Cr: 82,
    projectVivaOver2Cr: 165,
  },
  nonNep: {
    paperSettingUgPg: 440,
    paperSettingPet: 550,
    translationUgPg: 275,
    proofUgPg: 110,
    modelAnswerUgPg: 330,
    ugAssessment: { m100_3h: 16, m75_80_3h: 16, m75_80_2_5h: 12, m40_60_2h: 8 },
    ugModeration: { m100_3h: 20, m75_80_3h: 20, m75_80_2_5h: 15, m40_60_2h: 10 },
    pgAssessment: { m100_3h: 20, m75_80_3h: 20, m75_80_2_5h: 15, m40_60_2h: 10 },
    pgModeration: { m100_3h: 24, m75_80_3h: 24, m75_80_2_5h: 18, m40_60_2h: 12 },
    capAllowance: 175,
    capMinAb_3h: 25,
    capMinAb_2_5h: 30,
    capMinAb_2h: 40,
    internalAssessment: 4,
    revaluation: 25,
    projectVivaEach: 150,
  },
  pharmacy: {
    practicalOralFySyTyInt: 11,
    practicalOralFySyTyExt: 11,
    practicalOralFinalUgInt: 14,
    practicalOralFinalUgExt: 14,
    practicalOralPgInt: 33,
    practicalOralPgExt: 33,
    dissertationAssessmentInt: 50,
    dissertationAssessmentExt: 50,
    dissertationVivaInt: 50,
    dissertationVivaExt: 50,
    mpharmThesisVivaInt: 550,
    mpharmThesisVivaExt: 1100,
  },
  labSupport: {
    expertAssistant: 110,
    laboratoryAssistant: 88,
    attendant: 55,
    peon: 44,
  },
  allowances: {
    localTravel: 220,
    meetingAllowance: 275,
    capOfflineDirector: 2.2,
    capOfflineCoordinator: 1.65,
    capOfflineClerk: 1.1,
    capOfflinePeon: 0.55,
    capOfflineContingency: 0.55,
    capOnlineDirector: 1.0,
    capOnlineItCoordinator: 1.0,
    capOnlineAttendant: 0.5,
    depdsPrincipal: 6,
    depdsItCoordinator: 6,
    depdsPeon: 3,
    depdsPrinting: 55,
  },
  customRoles: [],
};

export function parsePdfRules(rulesJson?: string | null): PdfPriceSetRules {
  if (!rulesJson || !rulesJson.trim()) {
    return structuredClone(DEFAULT_PDF_RULES);
  }
  try {
    const parsed = JSON.parse(rulesJson) as Partial<PdfPriceSetRules>;
    return {
      conductByHours: {
        ...DEFAULT_PDF_RULES.conductByHours,
        ...(parsed.conductByHours || {}),
      },
      nepConductByHours: {
        ...DEFAULT_PDF_RULES.conductByHours,
        ...(parsed.nepConductByHours || {}),
      },
      nep: {
        ...DEFAULT_PDF_RULES.nep,
        ...(parsed.nep || {}),
        paperSetting: { ...DEFAULT_PDF_RULES.nep.paperSetting, ...(parsed.nep?.paperSetting || {}) },
        assessment: { ...DEFAULT_PDF_RULES.nep.assessment, ...(parsed.nep?.assessment || {}) },
        moderation: { ...DEFAULT_PDF_RULES.nep.moderation, ...(parsed.nep?.moderation || {}) },
        revaluation: { ...DEFAULT_PDF_RULES.nep.revaluation, ...(parsed.nep?.revaluation || {}) },
      },
      nonNep: {
        ...DEFAULT_PDF_RULES.nonNep,
        ...(parsed.nonNep || {}),
        ugAssessment: { ...DEFAULT_PDF_RULES.nonNep.ugAssessment, ...(parsed.nonNep?.ugAssessment || {}) },
        ugModeration: { ...DEFAULT_PDF_RULES.nonNep.ugModeration, ...(parsed.nonNep?.ugModeration || {}) },
        pgAssessment: { ...DEFAULT_PDF_RULES.nonNep.pgAssessment, ...(parsed.nonNep?.pgAssessment || {}) },
        pgModeration: { ...DEFAULT_PDF_RULES.nonNep.pgModeration, ...(parsed.nonNep?.pgModeration || {}) },
      },
      pharmacy: { ...DEFAULT_PDF_RULES.pharmacy, ...(parsed.pharmacy || {}) },
      labSupport: { ...DEFAULT_PDF_RULES.labSupport, ...(parsed.labSupport || {}) },
      allowances: { ...DEFAULT_PDF_RULES.allowances, ...(parsed.allowances || {}) },
      subjectEvalNonNep: parsed.subjectEvalNonNep,
      subjectEvalNep: parsed.subjectEvalNep,
      subjectEvalByCurriculumHours: parsed.subjectEvalByCurriculumHours,
      subjectEvalByCurriculumLevelHours: parsed.subjectEvalByCurriculumLevelHours,
      conductRatesByKey: parsed.conductRatesByKey,
      evalMatrixByCurriculumLevelHours: parsed.evalMatrixByCurriculumLevelHours,
      pharmacyByCurriculumHours: parsed.pharmacyByCurriculumHours,
      pharmacyByCurriculumLevelHours: parsed.pharmacyByCurriculumLevelHours,
      customCurriculums: Array.isArray(parsed.customCurriculums) ? parsed.customCurriculums : [],
      customHours: Array.isArray(parsed.customHours) ? parsed.customHours : [],
      customLevels: Array.isArray(parsed.customLevels) ? parsed.customLevels : [],
      hiddenCurriculums: Array.isArray(parsed.hiddenCurriculums) ? parsed.hiddenCurriculums : [],
      hiddenHours: Array.isArray(parsed.hiddenHours) ? parsed.hiddenHours : [],
      hiddenLevels: Array.isArray(parsed.hiddenLevels) ? parsed.hiddenLevels : [],
      customRoles: Array.isArray(parsed.customRoles) ? parsed.customRoles : [],
    };
  } catch {
    return structuredClone(DEFAULT_PDF_RULES);
  }
}

export function parseAssignedRoles(assignedRolesJson?: string | null): BillingRoleKey[] {
  if (!assignedRolesJson) return [];
  try {
    const arr = JSON.parse(assignedRolesJson);
    return Array.isArray(arr) ? arr.filter((x): x is BillingRoleKey => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export interface DutySlotItem {
  curriculum?: CurriculumType;
  level: ProgramLevel;
  hours: ExamHours;
  count: number;
}

export function parseAdditionalDuties(additionalDutiesJson?: string | null): Record<string, number> {
  if (!additionalDutiesJson) return {};
  try {
    const obj = JSON.parse(additionalDutiesJson);
    if (!obj || typeof obj !== "object") return {};
    const res: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k.startsWith("__") || typeof v === "boolean") continue;
      const n = Number(v);
      if (!isNaN(n) && n >= 0) res[k] = n;
    }
    return res;
  } catch {
    return {};
  }
}

export function parseAdditionalDutySlots(additionalDutiesJson?: string | null): Record<string, DutySlotItem[]> {
  if (!additionalDutiesJson) return {};
  try {
    const obj = JSON.parse(additionalDutiesJson);
    if (!obj || typeof obj !== "object" || !obj.__slots || typeof obj.__slots !== "object") return {};
    const res: Record<string, DutySlotItem[]> = {};
    for (const [k, arr] of Object.entries(obj.__slots as Record<string, unknown>)) {
      if (!Array.isArray(arr)) continue;
      const valid = arr
        .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === "object")
        .map((s) => ({
          curriculum: (typeof s.curriculum === "string" ? s.curriculum : undefined) as CurriculumType | undefined,
          level: (typeof s.level === "string" ? s.level : "UG") as ProgramLevel,
          hours: (typeof s.hours === "string" ? s.hours : "3h") as ExamHours,
          count: Math.max(0, Number(s.count) || 0),
        }));
      if (valid.length > 0) res[k] = valid;
    }
    return res;
  } catch {
    return {};
  }
}

export function derivePrimaryBillRoleType(
  roles: BillingRoleKey[],
  isExternal?: boolean
): "supervisor" | "examiner" | "moderator" | "external" {
  if (isExternal || roles.includes("external_examiner")) return "external";
  if (roles.includes("moderator")) return "moderator";
  if (roles.includes("internal_examiner") || roles.includes("paper_setter")) return "examiner";
  return "supervisor";
}

function getHourKey(hours?: ExamHours | string): keyof ConductHourRates {
  if (hours === "1h") return "oneHr";
  if (hours === "2h" || hours === "2.5h") return "twoHrs";
  return "threeHrs";
}

export function resolveTheoryRateFromRules(
  rules: PdfPriceSetRules,
  opts: {
    curriculumType?: CurriculumType | string;
    programLevel?: ProgramLevel | string;
    examHours?: ExamHours | string;
    creditTier?: CreditTier | string;
    marksTier?: string;
    isModerator?: boolean;
    isExternal?: boolean;
  }
): number {
  const isNep = opts.curriculumType === "NEP";
  const currKey = opts.curriculumType || "Non-NEP";
  const lvlKey = opts.programLevel || "UG";
  const hrsKey = opts.examHours || "3h";
  const isPg = lvlKey === "PG";
  const isMod = !!opts.isModerator;
  const isExt = !!opts.isExternal;

  const matrixEntry = rules.evalMatrixByCurriculumLevelHours?.[currKey]?.[lvlKey]?.[hrsKey];
  if (matrixEntry) {
    if (isMod && typeof matrixEntry.moderation === "number") return matrixEntry.moderation;
    if (!isMod && typeof matrixEntry.assessment === "number") return matrixEntry.assessment;
  }

  if (isNep) {
    const table = isMod ? rules.nep.moderation : rules.nep.assessment;
    const prefix = isPg ? "pg" : "ug";
    const cr = opts.creditTier === "upTo2" ? "2Cr" : "Over2Cr";
    const ext = isExt ? "Ext" : "Int";
    const key = `${prefix}${cr}${ext}` as keyof typeof table;
    return table[key] ?? 16;
  }

  const table = isPg
    ? isMod
      ? rules.nonNep.pgModeration
      : rules.nonNep.pgAssessment
    : isMod
      ? rules.nonNep.ugModeration
      : rules.nonNep.ugAssessment;

  if (opts.marksTier === "40_60" || opts.examHours === "2h" || opts.examHours === "1h") {
    return table.m40_60_2h;
  }
  if (opts.marksTier === "75_80_2_5h" || opts.examHours === "2.5h") {
    return table.m75_80_2_5h;
  }
  if (opts.marksTier === "75_80") {
    return table.m75_80_3h;
  }
  return table.m100_3h;
}

export function getAllRoleDefinitions(rules?: PdfPriceSetRules | null): RoleDefinition[] {
  const customDefs: RoleDefinition[] = (rules?.customRoles || []).map((cr) => ({
    key: cr.id,
    label: cr.label,
    shortLabel: cr.shortLabel || cr.label,
    group: cr.category === "non_teaching" ? "support" : "evaluation",
    unit: cr.unit || "day",
    pdfRef: "Custom",
    isCustom: true,
  }));
  return [...PDF_ROLE_DEFINITIONS, ...customDefs];
}

export function resolveRoleRateFromRules(
  rules: PdfPriceSetRules,
  roleKey: BillingRoleKey | string,
  opts: {
    curriculumType?: CurriculumType | string;
    programLevel?: ProgramLevel | string;
    examHours?: ExamHours | string;
    creditTier?: CreditTier | string;
    marksTier?: string;
    isExternal?: boolean;
  }
): number {
  const hKey = getHourKey(opts.examHours);
  const currKey = opts.curriculumType || "Non-NEP";
  const lvlKey = opts.programLevel || "UG";
  const hrsKey = opts.examHours || "3h";
  const isNep = currKey === "NEP";
  const isPg = lvlKey === "PG";
  const isExt = !!opts.isExternal;

  const matrixConduct = rules.conductRatesByKey?.[currKey]?.[lvlKey]?.[hrsKey]?.[roleKey];
  if (typeof matrixConduct === "number") {
    return matrixConduct;
  }

  const evalMatrixEntry = rules.evalMatrixByCurriculumLevelHours?.[currKey]?.[lvlKey]?.[hrsKey];
  if (roleKey === "paper_setter" && typeof evalMatrixEntry?.paperSetting === "number") {
    return evalMatrixEntry.paperSetting;
  }

  const evalCell = evalMatrixEntry;

  const conductTable = isNep
    ? rules.nepConductByHours || DEFAULT_PDF_RULES.conductByHours
    : rules.conductByHours;

  const customMatch = (rules.customRoles || []).find((cr) => cr.id === roleKey);
  if (customMatch) {
    if (customMatch.ratesByCurriculum && customMatch.ratesByCurriculum[currKey] !== undefined) {
      return Number(customMatch.ratesByCurriculum[currKey]) || 0;
    }
    return isNep ? Number(customMatch.nepRate) || 0 : Number(customMatch.nonNepRate) || 0;
  }

  switch (roleKey) {
    case "chief_conductor":
      return conductTable.chief_conductor[hKey];
    case "joint_chief_conductor":
      return conductTable.joint_chief_conductor[hKey];
    case "senior_supervisor":
      return conductTable.senior_supervisor[hKey];
    case "understudy_supervisor":
      return conductTable.understudy_supervisor[hKey];
    case "junior_supervisor":
      return conductTable.junior_supervisor[hKey];
    case "peon_waterman":
      return conductTable.peon_waterman[hKey];
    case "bell_boy_allied":
      return conductTable.bell_boy_allied[hKey];
    case "paper_setter":
      if (evalCell?.paperSetting !== undefined) return Number(evalCell.paperSetting) || 0;
      if (isNep) {
        const cr = opts.creditTier === "upTo2" ? "upTo2Cr" : "over2Cr";
        const ext = isExt ? "Ext" : "Int";
        return rules.nep.paperSetting[`${cr}${ext}` as keyof typeof rules.nep.paperSetting] as number;
      }
      return rules.nonNep.paperSettingUgPg;
    case "internal_examiner":
      return resolveTheoryRateFromRules(rules, { ...opts, isModerator: false, isExternal: false });
    case "external_examiner":
      return resolveTheoryRateFromRules(rules, { ...opts, isModerator: false, isExternal: true });
    case "moderator":
      return resolveTheoryRateFromRules(rules, { ...opts, isModerator: true, isExternal: isExt });
    case "revaluation":
      if (evalCell?.revaluation !== undefined) return Number(evalCell.revaluation) || 0;
      if (isNep) {
        if (isPg) {
          return isExt
            ? (opts.creditTier === "upTo2" ? rules.nep.revaluation.pg2CrExt : rules.nep.revaluation.pgOver2CrExt)
            : rules.nep.revaluation.ugOver2CrInt;
        }
        return isExt ? rules.nep.revaluation.ugOver2CrExt : rules.nep.revaluation.ugOver2CrInt;
      }
      return rules.nonNep.revaluation;
    case "expert_assistant":
    case "lab_assistant":
    case "lab_attendant":
    case "lab_peon":
    case "practical_pg":
    case "practical_ug_final":
    case "practical_ug":
    case "mpharm_thesis_viva":
    case "mpharm_dissertation":
    case "mpharm_dissertation_viva": {
      const pla = resolvePharmacyLabAllowanceRates(rules, opts.curriculumType, opts.examHours, opts.programLevel);
      if (roleKey === "expert_assistant") return pla.labSupport.expertAssistant;
      if (roleKey === "lab_assistant") return pla.labSupport.laboratoryAssistant;
      if (roleKey === "lab_attendant") return pla.labSupport.attendant;
      if (roleKey === "lab_peon") return pla.labSupport.peon;
      if (roleKey === "practical_pg") return isExt ? pla.pharmacy.practicalOralPgExt : pla.pharmacy.practicalOralPgInt;
      if (roleKey === "practical_ug_final") return isExt ? pla.pharmacy.practicalOralFinalUgExt : pla.pharmacy.practicalOralFinalUgInt;
      if (roleKey === "practical_ug") return isExt ? pla.pharmacy.practicalOralFySyTyExt : pla.pharmacy.practicalOralFySyTyInt;
      if (roleKey === "mpharm_thesis_viva") return isExt ? pla.pharmacy.mpharmThesisVivaExt : pla.pharmacy.mpharmThesisVivaInt;
      if (roleKey === "mpharm_dissertation") return isExt ? pla.pharmacy.dissertationAssessmentExt : pla.pharmacy.dissertationAssessmentInt;
      return isExt ? pla.pharmacy.dissertationVivaExt : pla.pharmacy.dissertationVivaInt;
    }
    case "clerk_accountant":
      return conductTable.clerk_accountant?.[hKey] ?? 165;
    default: {
      const pla = resolvePharmacyLabAllowanceRates(rules, opts.curriculumType, opts.examHours, opts.programLevel);
      return isPg ? pla.pharmacy.practicalOralPgInt : pla.pharmacy.practicalOralFySyTyInt;
    }
  }
}

export function resolvePharmacyLabAllowanceRates(
  rules: PdfPriceSetRules,
  curriculumType: CurriculumType | string = "Non-NEP",
  examHours: ExamHours | string = "3h",
  programLevel: ProgramLevel | string = "UG"
): {
  pharmacy: PdfPriceSetRules["pharmacy"];
  labSupport: PdfPriceSetRules["labSupport"];
  allowances: PdfPriceSetRules["allowances"];
} {
  const currKey: string = curriculumType || "Non-NEP";
  const hrsKey: string = examHours || "3h";
  const lvlKey: string = programLevel || "UG";
  const lvlOver = rules.pharmacyByCurriculumLevelHours?.[currKey]?.[lvlKey]?.[hrsKey];
  const hrOver = rules.pharmacyByCurriculumHours?.[currKey]?.[hrsKey];
  const isBaseBucket = currKey === "Non-NEP" && hrsKey === "3h" && lvlKey === "UG";
  return {
    pharmacy: {
      ...(isBaseBucket ? rules.pharmacy : DEFAULT_PDF_RULES.pharmacy),
      ...(hrOver?.pharmacy || {}),
      ...(lvlOver?.pharmacy || {}),
    },
    labSupport: {
      ...(isBaseBucket ? rules.labSupport : DEFAULT_PDF_RULES.labSupport),
      ...(hrOver?.labSupport || {}),
      ...(lvlOver?.labSupport || {}),
    },
    allowances: {
      ...(isBaseBucket ? rules.allowances : DEFAULT_PDF_RULES.allowances),
      ...(hrOver?.allowances || {}),
      ...(lvlOver?.allowances || {}),
    },
  };
}

export const DEFAULT_SUBJECT_EVAL_RATES: SubjectEvalRates = {
  theoryBooks: 16,
  twRate: 6,
  practicalRate: 10,
  oralRate: 10,
  projectOralRate: 25,
  meRate: 100,
  ttRate: 4,
};

export function resolveSubjectEvalRates(
  rules: PdfPriceSetRules,
  curriculumType: CurriculumType | string = "Non-NEP",
  fallback?: {
    theoryAssessmentRate?: number;
    twRate?: number;
    practicalRate?: number;
    oralRate?: number;
    owpRate?: number;
    projectOralRate?: number;
    meRate?: number;
    ttRate?: number;
  },
  examHours: ExamHours | string = "3h",
  programLevel: ProgramLevel | string = "UG"
): SubjectEvalRates {
  const currKey: string = curriculumType || "Non-NEP";
  const hrsKey: string = examHours || "3h";
  const lvlKey: string = programLevel || "UG";
  const lvlOverride = rules.subjectEvalByCurriculumLevelHours?.[currKey]?.[lvlKey]?.[hrsKey];
  const hrOverride = rules.subjectEvalByCurriculumHours?.[currKey]?.[hrsKey];
  const mergedOverride = { ...(hrOverride || {}), ...(lvlOverride || {}) };
  if (currKey === "Non-NEP" && hrsKey === "3h" && lvlKey === "UG") {
    return {
      theoryBooks:
        mergedOverride.theoryBooks ??
        rules.subjectEvalNonNep?.theoryBooks ??
        fallback?.theoryAssessmentRate ??
        rules.nonNep?.ugAssessment?.m100_3h ??
        DEFAULT_SUBJECT_EVAL_RATES.theoryBooks,
      twRate:
        mergedOverride.twRate ??
        rules.subjectEvalNonNep?.twRate ??
        fallback?.twRate ??
        DEFAULT_SUBJECT_EVAL_RATES.twRate,
      practicalRate:
        mergedOverride.practicalRate ??
        rules.subjectEvalNonNep?.practicalRate ??
        fallback?.practicalRate ??
        fallback?.owpRate ??
        DEFAULT_SUBJECT_EVAL_RATES.practicalRate,
      oralRate:
        mergedOverride.oralRate ??
        rules.subjectEvalNonNep?.oralRate ??
        fallback?.oralRate ??
        fallback?.owpRate ??
        DEFAULT_SUBJECT_EVAL_RATES.oralRate,
      projectOralRate:
        mergedOverride.projectOralRate ??
        rules.subjectEvalNonNep?.projectOralRate ??
        fallback?.projectOralRate ??
        DEFAULT_SUBJECT_EVAL_RATES.projectOralRate,
      meRate:
        mergedOverride.meRate ??
        rules.subjectEvalNonNep?.meRate ??
        fallback?.meRate ??
        DEFAULT_SUBJECT_EVAL_RATES.meRate,
      ttRate:
        mergedOverride.ttRate ??
        rules.subjectEvalNonNep?.ttRate ??
        fallback?.ttRate ??
        DEFAULT_SUBJECT_EVAL_RATES.ttRate,
    };
  }
  if (currKey === "NEP" && hrsKey === "3h" && lvlKey === "UG") {
    return {
      theoryBooks: mergedOverride.theoryBooks ?? rules.subjectEvalNep?.theoryBooks ?? DEFAULT_SUBJECT_EVAL_RATES.theoryBooks,
      twRate: mergedOverride.twRate ?? rules.subjectEvalNep?.twRate ?? DEFAULT_SUBJECT_EVAL_RATES.twRate,
      practicalRate: mergedOverride.practicalRate ?? rules.subjectEvalNep?.practicalRate ?? DEFAULT_SUBJECT_EVAL_RATES.practicalRate,
      oralRate: mergedOverride.oralRate ?? rules.subjectEvalNep?.oralRate ?? DEFAULT_SUBJECT_EVAL_RATES.oralRate,
      projectOralRate: mergedOverride.projectOralRate ?? rules.subjectEvalNep?.projectOralRate ?? DEFAULT_SUBJECT_EVAL_RATES.projectOralRate,
      meRate: mergedOverride.meRate ?? rules.subjectEvalNep?.meRate ?? DEFAULT_SUBJECT_EVAL_RATES.meRate,
      ttRate: mergedOverride.ttRate ?? rules.subjectEvalNep?.ttRate ?? DEFAULT_SUBJECT_EVAL_RATES.ttRate,
    };
  }
  return {
    theoryBooks: mergedOverride.theoryBooks ?? DEFAULT_SUBJECT_EVAL_RATES.theoryBooks,
    twRate: mergedOverride.twRate ?? DEFAULT_SUBJECT_EVAL_RATES.twRate,
    practicalRate: mergedOverride.practicalRate ?? DEFAULT_SUBJECT_EVAL_RATES.practicalRate,
    oralRate: mergedOverride.oralRate ?? DEFAULT_SUBJECT_EVAL_RATES.oralRate,
    projectOralRate: mergedOverride.projectOralRate ?? DEFAULT_SUBJECT_EVAL_RATES.projectOralRate,
    meRate: mergedOverride.meRate ?? DEFAULT_SUBJECT_EVAL_RATES.meRate,
    ttRate: mergedOverride.ttRate ?? DEFAULT_SUBJECT_EVAL_RATES.ttRate,
  };
}

