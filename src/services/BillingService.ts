import * as ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import apiClient from "../api/Client";
import { readCollegeId } from "../data/session";
import { appStorage } from "../utils/appStorage";
import {
  DEFAULT_PDF_RULES,
  parsePdfRules,
  parseAssignedRoles,
  parseAdditionalDuties,
  parseAdditionalDutySlots,
  derivePrimaryBillRoleType,
  resolveRoleRateFromRules,
  resolveTheoryRateFromRules,
  resolveSubjectEvalRates,
  resolvePharmacyLabAllowanceRates,
  getAllRoleDefinitions,
  PDF_ROLE_DEFINITIONS,
  getCurriculumOptions,
  getProgramLevelOptions,
  getExamHourOptions,
} from "./PdfPriceSetRules";
import type {
  CurriculumType,
  ProgramLevel,
  ExamHours,
  CreditTier,
  BillingRoleKey,
  ConductHourRates,
  CustomBillingRole,
  SubjectEvalRates,
  PdfPriceSetRules,
  DutySlotItem,
} from "./PdfPriceSetRules";

export {
  DEFAULT_PDF_RULES,
  parsePdfRules,
  parseAssignedRoles,
  parseAdditionalDuties,
  parseAdditionalDutySlots,
  derivePrimaryBillRoleType,
  resolveRoleRateFromRules,
  resolveTheoryRateFromRules,
  resolveSubjectEvalRates,
  resolvePharmacyLabAllowanceRates,
  getAllRoleDefinitions,
  PDF_ROLE_DEFINITIONS,
  getCurriculumOptions,
  getProgramLevelOptions,
  getExamHourOptions,
};
export type {
  CurriculumType,
  ProgramLevel,
  ExamHours,
  CreditTier,
  BillingRoleKey,
  ConductHourRates,
  CustomBillingRole,
  SubjectEvalRates,
  PdfPriceSetRules,
  DutySlotItem,
};

export function ensureValidGuid(id?: string): string {
  const guidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (id && guidRegex.test(id)) return id;
  if (id === "pset_standard_ug" || id === "pset_ug_standard")
    return "b1000000-0000-0000-0000-000000000001";
  if (id === "pset_pg_master") return "b1000000-0000-0000-0000-000000000002";
  if (id === "pset_external_visiting")
    return "b1000000-0000-0000-0000-000000000003";
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function toNullableGuid(val?: string | null): string | null {
  if (!val) return null;
  const guidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return guidRegex.test(val.trim()) ? val.trim() : null;
}

export function toNullableDate(val?: string | null): string | null {
  if (!val || typeof val !== "string" || !val.trim()) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Returns the absolute base URL of the client application, respecting import.meta.env.BASE_URL
 * for deployed sub-paths (e.g. https://domain.com/exam/ or http://localhost:5173/).
 */
export function getBillingAppUrl(): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const base = import.meta.env.BASE_URL || "/";
  const cleanBase = base.startsWith("/") ? base : `/${base}`;
  const full = `${origin}${cleanBase}`;
  return full.endsWith("/") ? full : `${full}/`;
}

export type BillRoleType = "supervisor" | "examiner" | "moderator" | "external";

export interface BillItem {
  id: string;
  subject: string;
  semester: string;
  curriculumType?: string;
  programLevel?: string;
  examHours?: string;
  rate: number;
  count: number; // papers, students, or days
  total: number;

  // Evaluation components per subject (Internal Staff: Theory, TW, Practical, Oral, TT)
  theoryCount?: number;
  theoryRate?: number;
  twCount?: number;
  twRate?: number;
  practicalCount?: number;
  practicalRate?: number;
  oralCount?: number;
  oralRate?: number;
  projectOralCount?: number;
  projectOralRate?: number;
  meCount?: number;
  meRate?: number;
  owpCount?: number; // legacy alias
  owpRate?: number;
  ttCount?: number;
  ttRate?: number;
}

export interface AllowanceItem {
  id: string;
  description: string;
  rate: number;
  days: number;
  total: number;
}

export interface StaffBill {
  id: string;
  collegeId?: string;
  billNo: string;
  date: string;
  ayid?: string;
  examTitle: string;
  dutyChartId?: string;
  examId?: string;
  staffId: string;
  staffName: string;
  department: string;
  employeeCode: string;
  bankAccNo: string;

  // Supervision
  seniorSupDays: number;
  seniorSupRate: number;
  seniorSupDates?: string;
  seniorSupTotal: number;

  juniorSupDays: number;
  juniorSupRate: number;
  juniorSupDates?: string;
  juniorSupTotal: number;

  // Theory Assessment
  assessmentItems: BillItem[];
  assessmentTotal: number;

  // Oral With Practical / Practical (OWP)
  owpItems: BillItem[];
  owpTotal: number;

  // Term Work (TW)
  twItems: BillItem[];
  twTotal: number;

  // Term Test / Internal Assessment (IA / TT)
  ttItems: BillItem[];
  ttTotal: number;

  // Oral Exam
  oralItems: BillItem[];
  oralTotal: number;

  // Project Oral
  projectOralItems?: BillItem[];
  projectOralTotal?: number;

  // Remuneration for ME (PG)
  meItems?: BillItem[];
  meTotal?: number;

  // Other Expenses / Remarks
  otherDescription: string;
  otherAmount: number;
  additionalDutyItems?: AllowanceItem[];

  // Leave & Bank Details from Staff Claim
  leaveDays?: number;
  leaveDatesAndReason?: string;
  bankName?: string;
  ifscCode?: string;
  claimId?: string;
  approvedAt?: string;

  // Grand total & words
  grandTotal: number;
  amountInWords: string;
  createdAt: string;
}

export interface ModeratorBill {
  id: string;
  collegeId?: string;
  billNo: string;
  date: string;
  ayid?: string;
  examTitle: string;
  dutyChartId?: string;
  examId?: string;
  branch: string;

  moderatorType: "internal" | "external";
  staffId?: string;
  moderatorName: string;
  collegeName: string;
  city: string;

  // Bank Info for payment
  bankAccNo?: string;
  bankName?: string;
  ifscCode?: string;

  // 1. Moderation of Papers
  moderationItems: BillItem[];
  moderationTotal: number;

  // 2. Travel Allowance (TA)
  travelItems: AllowanceItem[];
  travelTotal: number;

  // 3. CAP Allowance
  capItems: AllowanceItem[];
  capTotal: number;

  // 4. Others
  otherItems: AllowanceItem[];
  otherTotal: number;

  // Grand total & words
  grandTotal: number;
  amountInWords: string;
  preparedBy: string;
  createdAt: string;
}

export type ClaimStatus = "NOT_SENT" | "LINK_SENT" | "SUBMITTED" | "APPROVED" | "STOPPED" | "EXPIRED";

export interface StaffClaimResponse {
  id: string; // unique claim id
  collegeId?: string;
  token: string; // token for /billing-claim#<token>
  dutyChartId: string; // supervision letter session id
  sessionName: string; // supervision letter session name
  sessionHalf?: string;
  sessionDates?: string;
  examTitle?: string;
  examId?: string;
  ayid?: string;

  staffId: string;
  staffName: string;
  employeeCode: string;
  department: string;
  designation: string;
  isTeaching?: boolean;
  email: string;
  phone?: string;
  collegeName?: string;
  visitingCollegeName?: string;
  city?: string;
  isExternal?: boolean;

  // Supervision Duty Assigned from Session
  assignedSeniorSupDays: number;
  assignedSeniorSupDates: string;
  assignedJuniorSupDays: number;
  assignedJuniorSupDates: string;

  // Role Category
  roleType?: BillRoleType;

  // Moderator / External Travel & CAP Allowances
  travelDays?: number;
  travelRate?: number;
  travelDates?: string;
  capDays?: number;
  capRate?: number;

  // Staff Submitted / Admin Edited Data
  leaveDays?: number;
  leaveDatesAndReason?: string;
  attendedSeniorSupDays: number;
  seniorSupRate: number; // default 250
  attendedJuniorSupDays: number;
  juniorSupRate: number; // default 150

  // Other components
  paperCount: number;
  paperSubject: string;
  paperSemester: string;
  paperRate: number;
  paperItems?: BillItem[]; // Multiple evaluated or moderated subjects

  practicalCount?: number;
  practicalRate?: number;
  oralCount?: number;
  oralRate?: number;
  projectOralCount?: number;
  projectOralRate?: number;
  meCount?: number;
  meRate?: number;
  owpCount: number;
  owpSubject: string;
  owpSemester: string;
  owpRate: number;

  twCount: number;
  twSubject: string;
  twRate: number;

  ttCount: number;
  ttSubject: string;
  ttRate: number;

  otherAmount: number;
  otherDescription: string;

  // Bank Info
  bankAccNo: string;
  bankName: string;
  ifscCode: string;

  // Calculated Remuneration
  grandTotal: number;
  amountInWords: string;

  // Status & Notes
  status: ClaimStatus;
  sentAt?: string;
  submittedAt?: string;
  approvedAt?: string;
  approvedBy?: string;
  savedBillNo?: string;
  savedBillId?: string;
  remarks?: string;
  adminRemarks?: string;

  // Price Set & Staff Pricing Visibility
  priceSetId?: string;
  priceSetName?: string;
  showPricingToStaff?: boolean; // When true: faculty sees rates and calculations; when false: duty counts only

  // Circular 56788 Classification & Multi-Role Assignment
  curriculumType?: CurriculumType;
  programLevel?: ProgramLevel;
  examHours?: ExamHours;
  creditTier?: CreditTier;
  assignedRolesJson?: string;
  additionalDutiesJson?: string;
}

// ==========================================
// CLAIM PORTAL & OTP TYPES (backend contracts)
// ==========================================

export interface ClaimPortalInfo {
  Exists: boolean;
  StaffName: string;
  RoleType: string;
  SessionName: string;
  MaskedEmail: string;
  Status: string;
  IsSubmitted: boolean;
  IsApproved: boolean;
  IsOtpVerified: boolean;
  Claim?: any;
  Message?: string;
}

export interface ClaimOtpResult {
  Success: boolean;
  MaskedEmail: string;
  Message: string;
}

export interface VerifyClaimOtpResult {
  Success: boolean;
  Verified: boolean;
  Message: string;
  Claim?: any;
}

export interface ClaimEmailResult {
  Success: boolean;
  Message: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Extracts a clean, user-friendly error message from Axios or standard errors,
 * inspecting response.data.message, response.data.Message, validation errors, and network errors.
 */
export function getBillingErrorMessage(
  err: unknown,
  fallback = "An unexpected error occurred."
): string {
  if (!err) return fallback;
  if (typeof err === "string") return err;

  if (isRecord(err)) {
    const response = isRecord(err.response) ? err.response : undefined;
    if (response && isRecord(response.data)) {
      const data = response.data as Record<string, unknown>;
      if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
      if (typeof data.Message === "string" && data.Message.trim()) return data.Message.trim();
      if (typeof data.title === "string" && data.title.trim()) {
        if (isRecord(data.errors)) {
          const errList: string[] = [];
          for (const key of Object.keys(data.errors)) {
            const val = (data.errors as Record<string, unknown>)[key];
            if (Array.isArray(val)) {
              errList.push(...val.filter((v): v is string => typeof v === "string"));
            } else if (typeof val === "string") {
              errList.push(val);
            }
          }
          if (errList.length > 0) return `${data.title}: ${errList.join(", ")}`;
        }
        return data.title.trim();
      }
    }
    const errObj = err as { message?: unknown };
    if (typeof errObj.message === "string" && errObj.message.trim()) {
      return errObj.message.trim();
    }
  }

  return fallback;
}

// ==========================================
// CONFIGURABLE REMUNERATION RATES BY SECTION
// ==========================================

export interface BillingRates {
  seniorSupRate: number; // default: 250 (₹/day)
  juniorSupRate: number; // default: 150 (₹/session)
  theoryAssessmentRate: number; // default: 16 (₹/answer book)
  moderationRate: number; // default: 20 (₹/paper)
  practicalRate?: number; // default: 10 (₹/student)
  oralRate?: number; // default: 10 (₹/student)
  projectOralRate?: number; // default: 25 (₹/student)
  meRate?: number; // default: 100 (₹/student or dissertation)
  owpRate: number; // default: 10 (₹/student, alias/fallback)
  twRate: number; // default: 6 (₹/student)
  ttRate: number; // default: 4 (₹/student)
  travelAllowanceRate: number; // default: 200 (₹/day)
  capAllowanceRate: number; // default: 175 (₹/day)
}

export const DEFAULT_BILLING_RATES: BillingRates = {
  seniorSupRate: 250,
  juniorSupRate: 150,
  theoryAssessmentRate: 16,
  moderationRate: 20,
  practicalRate: 10,
  oralRate: 10,
  projectOralRate: 25,
  meRate: 100,
  owpRate: 10,
  twRate: 6,
  ttRate: 4,
  travelAllowanceRate: 200,
  capAllowanceRate: 175,
};

// ==========================================
// PRICE SETS (MULTIPLE REMUNERATION TEMPLATES)
// ==========================================

export interface BillingPriceSet extends BillingRates {
  id: string;
  collegeId?: string;
  name: string;
  description?: string;
  isDefault?: boolean;
  showPricingToStaff: boolean; // toggle: show pricing & multiplied total or duty counts only
  rulesJson?: string;
  createdAt?: string;
}

export const DEFAULT_PRICE_SETS: BillingPriceSet[] = [
  {
    id: "pset_standard_ug",
    name: "Standard University Rates",
    description:
      "Default standard remuneration rates for Undergraduate Theory & Practical Examinations.",
    isDefault: true,
    showPricingToStaff: true,
    seniorSupRate: 250,
    juniorSupRate: 150,
    theoryAssessmentRate: 16,
    moderationRate: 20,
    practicalRate: 10,
    oralRate: 10,
    projectOralRate: 25,
    meRate: 100,
    owpRate: 10,
    twRate: 6,
    ttRate: 4,
    travelAllowanceRate: 200,
    capAllowanceRate: 175,
  },
  {
    id: "pset_pg_master",
    name: "PG / Master's Exam Rates",
    description:
      "Enhanced remuneration rates for Post-Graduate M.Pharm / M.Tech examinations.",
    isDefault: false,
    showPricingToStaff: true,
    seniorSupRate: 350,
    juniorSupRate: 200,
    theoryAssessmentRate: 24,
    moderationRate: 30,
    practicalRate: 18,
    oralRate: 18,
    projectOralRate: 40,
    meRate: 150,
    owpRate: 18,
    twRate: 10,
    ttRate: 6,
    travelAllowanceRate: 300,
    capAllowanceRate: 250,
  },
  {
    id: "pset_external_visiting",
    name: "External / Visiting Panel Rates",
    description:
      "Special conveyance and honorarium rates for external examiners and visiting faculty.",
    isDefault: false,
    showPricingToStaff: true,
    seniorSupRate: 400,
    juniorSupRate: 250,
    theoryAssessmentRate: 20,
    moderationRate: 25,
    practicalRate: 15,
    oralRate: 15,
    projectOralRate: 35,
    meRate: 150,
    owpRate: 15,
    twRate: 8,
    ttRate: 5,
    travelAllowanceRate: 500,
    capAllowanceRate: 300,
  },
];

const STAFF_BILLS_KEY = "gradesphere_staff_bills";
const MOD_BILLS_KEY = "gradesphere_moderator_bills";
const STAFF_CLAIMS_KEY = "gradesphere_staff_claims";
const BILLING_RATES_KEY = "gradesphere_billing_rates";
const PRICE_SETS_KEY = "gradesphere_price_sets";

export function getBillingCollegeId(collegeId?: string): string {
  if (collegeId && collegeId.trim()) return collegeId.trim();
  const token = appStorage.get("authToken");
  const fromToken = readCollegeId(token, null);
  if (fromToken) return fromToken;
  const userStr = appStorage.get("authUser");
  if (userStr) {
    try {
      const u = JSON.parse(userStr);
      if (u.CollegeId) return u.CollegeId;
    } catch { }
  }
  return "global";
}

export function getScopedStorageKey(baseKey: string, collegeId?: string): string {
  const cid = getBillingCollegeId(collegeId);
  return `${baseKey}_${cid}`;
}

// Automatically clean up old un-scoped global keys that might leak cross-organization data
try {
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(STAFF_BILLS_KEY);
    localStorage.removeItem(MOD_BILLS_KEY);
    localStorage.removeItem(STAFF_CLAIMS_KEY);
    localStorage.removeItem("exam_staff_bills");
    localStorage.removeItem("exam_moderator_bills");
    localStorage.removeItem("exam_staff_claims");
  }
} catch { }

/** Convert a number into Indian Rupee Words format */
export function numberToWords(amount: number): string {
  if (!amount || isNaN(amount) || amount <= 0) return "Zero Rupees Only";

  const num = Math.round(amount);

  const a = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const b = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  function convertLessThanOneThousand(n: number): string {
    let word = "";
    if (n >= 100) {
      word += a[Math.floor(n / 100)] + " Hundred ";
      n %= 100;
    }
    if (n > 0) {
      if (word !== "") word += "and ";
      if (n < 20) {
        word += a[n];
      } else {
        word += b[Math.floor(n / 10)];
        if (n % 10 > 0) word += " " + a[n % 10];
      }
    }
    return word.trim();
  }

  let words = "";
  let rem = num;

  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  if (crore > 0) {
    words += convertLessThanOneThousand(crore) + " Crore ";
  }

  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  if (lakh > 0) {
    words += convertLessThanOneThousand(lakh) + " Lakh ";
  }

  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  if (thousand > 0) {
    words += convertLessThanOneThousand(thousand) + " Thousand ";
  }

  if (rem > 0) {
    words += convertLessThanOneThousand(rem);
  }

  return `${words.trim()} Rupees Only`;
}

export const BillingService = {
  // Multiple Price Sets
  getPriceSets(collegeId?: string): BillingPriceSet[] {
    try {
      const data = localStorage.getItem(getScopedStorageKey(PRICE_SETS_KEY, collegeId));
      if (!data) return DEFAULT_PRICE_SETS.map((p) => ({ ...p }));
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Completely exclude any duty verification preset
        const filtered = parsed.filter(
          (p: any) =>
            p.id !== "pset_duty_verification_only" &&
            !p.name?.toLowerCase().includes("duty verification"),
        );
        if (filtered.length === 0)
          return DEFAULT_PRICE_SETS.map((p) => ({ ...p }));
        return filtered.map((p: any) => {
          const fallback =
            DEFAULT_PRICE_SETS.find((d) => d.id === p.id) ||
            DEFAULT_PRICE_SETS[0];
          const rawName = (p.name || fallback.name || "").trim();
          const normalizedName =
            !rawName || rawName.toLowerCase() === "remuneration rates"
              ? "Standard University Rates"
              : rawName;
          return {
            ...fallback,
            ...p,
            name: normalizedName,
            id: p.id || ensureValidGuid(),
            seniorSupRate: p.seniorSupRate ?? fallback.seniorSupRate ?? 250,
            juniorSupRate: p.juniorSupRate ?? fallback.juniorSupRate ?? 150,
            theoryAssessmentRate:
              p.theoryAssessmentRate ?? fallback.theoryAssessmentRate ?? 16,
            moderationRate: p.moderationRate ?? fallback.moderationRate ?? 20,
            twRate: p.twRate ?? fallback.twRate ?? 6,
            practicalRate:
              p.practicalRate ?? p.owpRate ?? fallback.practicalRate ?? 10,
            oralRate: p.oralRate ?? p.owpRate ?? fallback.oralRate ?? 10,
            projectOralRate:
              p.projectOralRate ?? fallback.projectOralRate ?? 25,
            meRate: p.meRate ?? fallback.meRate ?? 100,
            owpRate: p.owpRate ?? fallback.owpRate ?? 10,
            ttRate: p.ttRate ?? fallback.ttRate ?? 4,
            travelAllowanceRate:
              p.travelAllowanceRate ?? fallback.travelAllowanceRate ?? 200,
            capAllowanceRate:
              p.capAllowanceRate ?? fallback.capAllowanceRate ?? 175,
            showPricingToStaff: p.showPricingToStaff ?? true,
          };
        });
      }
      return DEFAULT_PRICE_SETS.map((p) => ({ ...p }));
    } catch {
      return DEFAULT_PRICE_SETS.map((p) => ({ ...p }));
    }
  },

  async fetchPriceSetsFromApi(): Promise<BillingPriceSet[]> {
    try {
      const response =
        await apiClient.get<BillingPriceSet[]>("/Billing/pricesets");
      if (
        response.data &&
        Array.isArray(response.data) &&
        response.data.length > 0
      ) {
        const cleaned: BillingPriceSet[] = response.data
          .filter(
            (p) =>
              p.id !== "pset_duty_verification_only" &&
              !p.name?.toLowerCase().includes("duty verification"),
          )
          .map((p) => {
            const rawName = (p.name || "").trim();
            const normalizedName =
              !rawName || rawName.toLowerCase() === "remuneration rates"
                ? "Standard University Rates"
                : rawName;
            return {
              id: p.id || ensureValidGuid(),
              name: normalizedName,
            description: p.description || "",
            isDefault: !!p.isDefault,
            showPricingToStaff: p.showPricingToStaff ?? true,
            seniorSupRate: Number(p.seniorSupRate) || 250,
            juniorSupRate: Number(p.juniorSupRate) || 150,
            theoryAssessmentRate: Number(p.theoryAssessmentRate) || 16,
            moderationRate: Number(p.moderationRate) || 20,
            twRate: Number(p.twRate) || 6,
            practicalRate: Number(p.practicalRate ?? p.owpRate) || 10,
            oralRate: Number(p.oralRate ?? p.owpRate) || 10,
            projectOralRate: Number(p.projectOralRate) || 25,
            meRate: Number(p.meRate) || 100,
            owpRate: Number(p.owpRate) || 10,
            ttRate: Number(p.ttRate) || 4,
            travelAllowanceRate: Number(p.travelAllowanceRate) || 200,
            capAllowanceRate: Number(p.capAllowanceRate) || 175,
            rulesJson: p.rulesJson || JSON.stringify(DEFAULT_PDF_RULES),
          };
        });
        this.savePriceSets(cleaned);
        return cleaned;
      }
    } catch (err) {
      console.warn(
        "Could not fetch price sets from backend API, using local storage cache:",
        err,
      );
    }
    return this.getPriceSets();
  },

  async savePriceSetToApi(priceSet: BillingPriceSet): Promise<BillingPriceSet> {
    const payload = {
      ...priceSet,
      id: ensureValidGuid(priceSet.id),
    };
    try {
      const response = await apiClient.post<BillingPriceSet>(
        "/Billing/pricesets",
        payload,
      );
      const saved = response.data || payload;
      this.savePriceSet(saved);
      return saved;
    } catch (err) {
      console.warn("Could not save price set to API, saved locally:", err);
      return this.savePriceSet(payload);
    }
  },

  async deletePriceSetFromApi(id: string): Promise<boolean> {
    try {
      await apiClient.delete(`/Billing/pricesets/${id}`);
    } catch (err) {
      console.warn("Could not delete price set from API:", err);
    }
    this.deletePriceSet(id);
    return true;
  },

  getPriceSetById(id: string): BillingPriceSet | undefined {
    const list = this.getPriceSets();
    return list.find((s) => s.id === id);
  },

  getDefaultPriceSet(collegeId?: string): BillingPriceSet {
    const sets = this.getPriceSets(collegeId);
    const explicitDefault = sets.find((s) => s.isDefault);
    if (explicitDefault) return explicitDefault;
    const standard = sets.find(
      (s) => s.id === "pset_standard_ug" || s.name.toLowerCase().includes("standard")
    );
    if (standard) return standard;
    return sets[0] || DEFAULT_PRICE_SETS[0];
  },

  resolvePriceSetGuid(idOrName?: string | null, collegeId?: string): string | null {
    if (!idOrName) return null;
    const clean = String(idOrName).trim();
    const directGuid = toNullableGuid(clean);
    if (directGuid) return directGuid;

    try {
      const sets = this.getPriceSets(collegeId);
      const lower = clean.toLowerCase();
      const matched = sets.find(
        (s) =>
          s.id?.toLowerCase() === lower ||
          s.name?.trim().toLowerCase() === lower ||
          (lower === "pset_standard_ug" && (s.name.toLowerCase().includes("standard") || s.name.toLowerCase().includes("remuneration"))) ||
          (lower === "pset_pg_master" && s.name.toLowerCase().includes("pg")) ||
          (lower === "pset_external_visiting" && s.name.toLowerCase().includes("external"))
      );
      if (matched?.id && toNullableGuid(matched.id)) {
        return matched.id;
      }
    } catch {
      // ignore
    }
    return null;
  },

  savePriceSets(sets: BillingPriceSet[], collegeId?: string): BillingPriceSet[] {
    const cleaned = sets.filter(
      (s) =>
        s.id !== "pset_duty_verification_only" &&
        !s.name?.toLowerCase().includes("duty verification"),
    );
    localStorage.setItem(getScopedStorageKey(PRICE_SETS_KEY, collegeId), JSON.stringify(cleaned));
    // Also keep active default rates in sync with default price set
    const defaultSet = cleaned.find((s) => s.isDefault) || cleaned[0];
    if (defaultSet) {
      this.saveBillingRates({
        seniorSupRate: defaultSet.seniorSupRate,
        juniorSupRate: defaultSet.juniorSupRate,
        theoryAssessmentRate: defaultSet.theoryAssessmentRate,
        moderationRate: defaultSet.moderationRate,
        owpRate: defaultSet.owpRate,
        twRate: defaultSet.twRate,
        ttRate: defaultSet.ttRate,
        travelAllowanceRate: defaultSet.travelAllowanceRate,
        capAllowanceRate: defaultSet.capAllowanceRate,
      }, collegeId);
    }
    return cleaned;
  },

  savePriceSet(priceSet: BillingPriceSet, collegeId?: string): BillingPriceSet {
    const sets = this.getPriceSets(collegeId);
    const idx = sets.findIndex((s) => s.id === priceSet.id);
    if (idx >= 0) {
      sets[idx] = priceSet;
    } else {
      sets.push(priceSet);
    }
    this.savePriceSets(sets, collegeId);
    return priceSet;
  },

  deletePriceSet(id: string, collegeId?: string): BillingPriceSet[] {
    let sets = this.getPriceSets(collegeId);
    sets = sets.filter((s) => s.id !== id);
    if (sets.length === 0) {
      sets = DEFAULT_PRICE_SETS.map((p) => ({ ...p }));
    } else if (!sets.some((s) => s.isDefault)) {
      sets[0].isDefault = true;
    }
    this.savePriceSets(sets, collegeId);
    return sets;
  },

  resetPriceSets(collegeId?: string): BillingPriceSet[] {
    localStorage.removeItem(getScopedStorageKey(PRICE_SETS_KEY, collegeId));
    return DEFAULT_PRICE_SETS.map((p) => ({ ...p }));
  },

  // Configurable Remuneration Rates
  getBillingRates(collegeId?: string): BillingRates {
    try {
      const data = localStorage.getItem(getScopedStorageKey(BILLING_RATES_KEY, collegeId));
      if (!data) return { ...DEFAULT_BILLING_RATES };
      return { ...DEFAULT_BILLING_RATES, ...JSON.parse(data) };
    } catch {
      return { ...DEFAULT_BILLING_RATES };
    }
  },

  saveBillingRates(rates: BillingRates, collegeId?: string): BillingRates {
    localStorage.setItem(getScopedStorageKey(BILLING_RATES_KEY, collegeId), JSON.stringify(rates));
    return rates;
  },

  resetBillingRates(collegeId?: string): BillingRates {
    localStorage.removeItem(getScopedStorageKey(BILLING_RATES_KEY, collegeId));
    return { ...DEFAULT_BILLING_RATES };
  },

  // Staff Bills
  getStaffBills(collegeId?: string): StaffBill[] {
    try {
      const data = localStorage.getItem(getScopedStorageKey(STAFF_BILLS_KEY, collegeId));
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  saveStaffBill(bill: StaffBill, collegeId?: string): StaffBill {
    const cid = getBillingCollegeId(collegeId || bill.collegeId);
    const billToSave = { ...bill, collegeId: cid };
    const list = this.getStaffBills(cid);
    const index = list.findIndex(
      (b) =>
        (b.id === billToSave.id &&
          (!billToSave.examId || !b.examId || b.examId === billToSave.examId) &&
          (!billToSave.dutyChartId || !b.dutyChartId || b.dutyChartId === billToSave.dutyChartId)) ||
        (billToSave.billNo && b.billNo && b.billNo.toLowerCase() === billToSave.billNo.toLowerCase()),
    );
    if (index >= 0) {
      list[index] = { ...billToSave, id: list[index].id };
    } else {
      list.unshift(billToSave);
    }
    localStorage.setItem(getScopedStorageKey(STAFF_BILLS_KEY, cid), JSON.stringify(list));
    return billToSave;
  },

  deleteStaffBill(id: string, collegeId?: string): boolean {
    const cid = getBillingCollegeId(collegeId);
    const list = this.getStaffBills(cid).filter((b) => b.id !== id);
    localStorage.setItem(getScopedStorageKey(STAFF_BILLS_KEY, cid), JSON.stringify(list));
    return true;
  },

  getStaffBillByNo(billNo: string, collegeId?: string): StaffBill | undefined {
    const clean = billNo.trim().toLowerCase();
    return this.getStaffBills(collegeId).find(
      (b) => b.billNo.trim().toLowerCase() === clean,
    );
  },

  // Moderator Bills
  getModeratorBills(collegeId?: string): ModeratorBill[] {
    try {
      const data = localStorage.getItem(getScopedStorageKey(MOD_BILLS_KEY, collegeId));
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  saveModeratorBill(bill: ModeratorBill, collegeId?: string): ModeratorBill {
    const cid = getBillingCollegeId(collegeId || bill.collegeId);
    const billToSave = { ...bill, collegeId: cid };
    const list = this.getModeratorBills(cid);
    const index = list.findIndex(
      (b) =>
        (b.id === billToSave.id &&
          (!billToSave.examId || !b.examId || b.examId === billToSave.examId) &&
          (!billToSave.dutyChartId || !b.dutyChartId || b.dutyChartId === billToSave.dutyChartId)) ||
        (billToSave.billNo && b.billNo && b.billNo.toLowerCase() === billToSave.billNo.toLowerCase()),
    );
    if (index >= 0) {
      list[index] = { ...billToSave, id: list[index].id };
    } else {
      list.unshift(billToSave);
    }
    localStorage.setItem(getScopedStorageKey(MOD_BILLS_KEY, cid), JSON.stringify(list));
    return billToSave;
  },

  deleteModeratorBill(id: string, collegeId?: string): boolean {
    const cid = getBillingCollegeId(collegeId);
    const list = this.getModeratorBills(cid).filter((b) => b.id !== id);
    localStorage.setItem(getScopedStorageKey(MOD_BILLS_KEY, cid), JSON.stringify(list));
    return true;
  },

  getModeratorBillByNo(billNo: string, collegeId?: string): ModeratorBill | undefined {
    const clean = billNo.trim().toLowerCase();
    return this.getModeratorBills(collegeId).find(
      (b) => b.billNo.trim().toLowerCase() === clean,
    );
  },

  // Collect all known bill numbers across bills, claims, and local storage to prevent repetition (scoped by type)
  getAllKnownBillNos(type: "STAFF" | "MOD", collegeId?: string): Set<string> {
    const cid = getBillingCollegeId(collegeId);
    const set = new Set<string>();
    const year = new Date().getFullYear();
    const prefix = type === "STAFF" ? `STF/${year}/` : `MOD/${year}/`;

    if (type === "STAFF") {
      const staffBills = this.getStaffBills(cid);
      staffBills.forEach((b) => {
        if (b.billNo && b.billNo.startsWith(prefix)) set.add(b.billNo.trim());
      });
      const claims = this.getStaffClaims(cid);
      claims.forEach((c) => {
        if (c.savedBillNo && c.savedBillNo.startsWith(prefix)) set.add(c.savedBillNo.trim());
      });
    } else {
      const modBills = this.getModeratorBills(cid);
      modBills.forEach((b) => {
        if (b.billNo && b.billNo.startsWith(prefix)) set.add(b.billNo.trim());
      });
      const claims = this.getStaffClaims(cid);
      claims.forEach((c) => {
        if (c.savedBillNo && c.savedBillNo.startsWith(prefix)) set.add(c.savedBillNo.trim());
      });
    }

    return set;
  },

  // Collision-free Next bill no generator
  getNextBillNo(type: "STAFF" | "MOD", collegeId?: string, additionalExistingNos?: string[]): string {
    const year = new Date().getFullYear();
    const prefix = type === "STAFF" ? `STF/${year}/` : `MOD/${year}/`;
    const knownNos = this.getAllKnownBillNos(type, collegeId);
    if (additionalExistingNos) {
      additionalExistingNos.forEach((n) => {
        if (n && n.startsWith(prefix)) knownNos.add(n.trim());
      });
    }

    let maxNum = 0;
    for (const bNo of knownNos) {
      if (bNo.startsWith(prefix)) {
        const rawSuffix = bNo.replace(prefix, "").trim();
        const numPart = parseInt(rawSuffix, 10);
        if (!isNaN(numPart) && numPart > maxNum) {
          maxNum = numPart;
        }
      }
    }

    let nextNum = maxNum + 1;
    let candidate = `${prefix}${String(nextNum).padStart(3, "0")}`;
    while (knownNos.has(candidate)) {
      nextNum++;
      candidate = `${prefix}${String(nextNum).padStart(3, "0")}`;
    }
    return candidate;
  },

  generateNextBillNos(type: "STAFF" | "MOD", count: number, collegeId?: string, additionalExistingNos?: string[]): string[] {
    const year = new Date().getFullYear();
    const prefix = type === "STAFF" ? `STF/${year}/` : `MOD/${year}/`;
    const knownNos = this.getAllKnownBillNos(type, collegeId);
    if (additionalExistingNos) {
      additionalExistingNos.forEach((n) => {
        if (n && n.startsWith(prefix)) knownNos.add(n.trim());
      });
    }

    let maxNum = 0;
    for (const bNo of knownNos) {
      if (bNo.startsWith(prefix)) {
        const rawSuffix = bNo.replace(prefix, "").trim();
        const numPart = parseInt(rawSuffix, 10);
        if (!isNaN(numPart) && numPart > maxNum) {
          maxNum = numPart;
        }
      }
    }

    const result: string[] = [];
    let nextNum = maxNum + 1;
    while (result.length < count) {
      const candidate = `${prefix}${String(nextNum).padStart(3, "0")}`;
      if (!knownNos.has(candidate)) {
        result.push(candidate);
        knownNos.add(candidate);
      }
      nextNum++;
    }
    return result;
  },

  async getNextBillNoFromApi(type: "STAFF" | "MOD", collegeId?: string): Promise<string> {
    try {
      const response = await apiClient.get<{ billNo: string }>(
        `/Billing/next-bill-no?type=${type}${collegeId ? `&collegeId=${collegeId}` : ""}`
      );
      if (response.data && response.data.billNo) {
        return response.data.billNo;
      }
    } catch (err) {
      console.warn("Could not fetch next bill no from API, falling back to local computation:", err);
    }
    return this.getNextBillNo(type, collegeId);
  },

  saveStaffBills(bills: StaffBill[], collegeId?: string): StaffBill[] {
    const cid = getBillingCollegeId(collegeId);
    const list = this.getStaffBills(cid);
    bills.forEach((bill) => {
      const billToSave = { ...bill, collegeId: cid };
      const index = list.findIndex(
        (b) =>
          (b.id === billToSave.id &&
            (!billToSave.examId || !b.examId || b.examId === billToSave.examId) &&
            (!billToSave.dutyChartId || !b.dutyChartId || b.dutyChartId === billToSave.dutyChartId)) ||
          (billToSave.billNo && b.billNo && b.billNo.toLowerCase() === billToSave.billNo.toLowerCase()),
      );
      if (index >= 0) {
        list[index] = { ...billToSave, id: list[index].id };
      } else {
        list.unshift(billToSave);
      }
    });
    localStorage.setItem(getScopedStorageKey(STAFF_BILLS_KEY, cid), JSON.stringify(list));
    return bills;
  },

  saveModeratorBills(bills: ModeratorBill[], collegeId?: string): ModeratorBill[] {
    const cid = getBillingCollegeId(collegeId);
    const list = this.getModeratorBills(cid);
    bills.forEach((bill) => {
      const billToSave = { ...bill, collegeId: cid };
      const index = list.findIndex(
        (b) =>
          (b.id === billToSave.id &&
            (!billToSave.examId || !b.examId || b.examId === billToSave.examId) &&
            (!billToSave.dutyChartId || !b.dutyChartId || b.dutyChartId === billToSave.dutyChartId)) ||
          (billToSave.billNo && b.billNo && b.billNo.toLowerCase() === billToSave.billNo.toLowerCase()),
      );
      if (index >= 0) {
        list[index] = { ...billToSave, id: list[index].id };
      } else {
        list.unshift(billToSave);
      }
    });
    localStorage.setItem(getScopedStorageKey(MOD_BILLS_KEY, cid), JSON.stringify(list));
    return bills;
  },

  /**
   * Export Moderator Bills matching moderator_rpt.xls structure
   * Header: Sr No., Prepared By, Moderator Name, College Name, Subjects/No. of subjects,
   * Moderation, Travel Allowence, Cap Allowence, Others, Total bill, On date
   */
  async exportModeratorReportToExcel(
    bills: ModeratorBill[],
    fileName = "moderator_rpt.xlsx",
  ) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Moderator Register");

    worksheet.columns = [
      { header: "Sr No.", key: "srNo", width: 8 },
      { header: "Prepared By", key: "preparedBy", width: 24 },
      { header: "Moderator Name", key: "moderatorName", width: 24 },
      { header: "College Name", key: "collegeName", width: 28 },
      { header: "Subjects/No. of subjects", key: "subjects", width: 26 },
      { header: "Moderation", key: "moderation", width: 14 },
      { header: "Travel Allowence", key: "travel", width: 16 },
      { header: "Cap Allowence", key: "cap", width: 16 },
      { header: "Others", key: "others", width: 12 },
      { header: "Total bill", key: "totalBill", width: 14 },
      { header: "On date", key: "onDate", width: 14 },
    ];

    // Header styling
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: "FF000000" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFDFF0D8" }, // Light green as in moderator_rpt.xls
    };
    headerRow.alignment = { vertical: "middle", horizontal: "center" };
    headerRow.height = 28;

    bills.forEach((b, idx) => {
      const subjectSummary =
        b.moderationItems
          .map((m) => `${m.subject || "Subject"} (${m.count})`)
          .filter(Boolean)
          .join(", ") || `${b.moderationItems.length} subjects`;

      const row = worksheet.addRow({
        srNo: idx + 1,
        preparedBy: b.preparedBy || "Exam Office",
        moderatorName: b.moderatorName,
        collegeName: b.collegeName || "Self",
        subjects: subjectSummary,
        moderation: b.moderationTotal,
        travel: b.travelTotal,
        cap: b.capTotal,
        others: b.otherTotal,
        totalBill: b.grandTotal,
        onDate: b.date,
      });

      row.alignment = { vertical: "middle", horizontal: "center" };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, fileName);
  },

  /** Export Staff Bills Ledger */
  async exportStaffBillsToExcel(
    bills: StaffBill[],
    fileName = "staff_billing_rpt.xlsx",
  ) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Staff Bills");

    worksheet.columns = [
      { header: "Sr No.", key: "srNo", width: 8 },
      { header: "Bill No.", key: "billNo", width: 16 },
      { header: "Date", key: "date", width: 14 },
      { header: "Staff Name", key: "name", width: 24 },
      { header: "Emp Code", key: "code", width: 14 },
      { header: "Department", key: "dept", width: 20 },
      { header: "Bank A/C No.", key: "bank", width: 20 },
      { header: "Supervision", key: "sup", width: 14 },
      { header: "Assessment", key: "assess", width: 14 },
      { header: "Practical/Oral", key: "prac", width: 14 },
      { header: "Term Work/IA", key: "tw", width: 14 },
      { header: "Others", key: "others", width: 12 },
      { header: "Grand Total (Rs.)", key: "total", width: 16 },
    ];

    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0F2FE" },
    };
    headerRow.alignment = { vertical: "middle", horizontal: "center" };
    headerRow.height = 28;

    bills.forEach((b, idx) => {
      const row = worksheet.addRow({
        srNo: idx + 1,
        billNo: b.billNo,
        date: b.date,
        name: b.staffName,
        code: b.employeeCode || "-",
        dept: b.department || "-",
        bank: b.bankAccNo || "-",
        sup: (b.seniorSupTotal || 0) + (b.juniorSupTotal || 0),
        assess: b.assessmentTotal || 0,
        prac: (b.owpTotal || 0) + (b.oralTotal || 0),
        tw: (b.twTotal || 0) + (b.ttTotal || 0),
        others: b.otherAmount || 0,
        total: b.grandTotal,
      });
      row.alignment = { vertical: "middle", horizontal: "center" };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, fileName);
  },

  // ==========================================
  // STAFF CLAIM RESPONSES & WORKFLOW
  // ==========================================

  getStaffClaims(dutyChartId?: string, collegeId?: string): StaffClaimResponse[] {
    try {
      const cid = getBillingCollegeId(collegeId);
      const data = localStorage.getItem(getScopedStorageKey(STAFF_CLAIMS_KEY, cid));
      const list: StaffClaimResponse[] = data ? JSON.parse(data) : [];
      if (dutyChartId) {
        const targetLower = dutyChartId.trim().toLowerCase();
        return list.filter((c) =>
          (c.dutyChartId && c.dutyChartId.trim().toLowerCase() === targetLower) ||
          (c.examId && c.examId.trim().toLowerCase() === targetLower)
        );
      }
      return list;
    } catch {
      return [];
    }
  },

  getStaffClaimByToken(token: string, collegeId?: string): StaffClaimResponse | undefined {
    const list = this.getStaffClaims(undefined, collegeId);
    const clean = token.trim();
    return list.find((c) => c.token === clean);
  },

  getStaffClaimById(id: string, collegeId?: string): StaffClaimResponse | undefined {
    const list = this.getStaffClaims(undefined, collegeId);
    return list.find((c) => c.id === id);
  },

  generateClaimToken(): string {
    return (
      "clm_" +
      Math.random().toString(36).substring(2, 10) +
      Date.now().toString(36)
    );
  },

  calculateClaimTotal(c: Partial<StaffClaimResponse>): {
    total: number;
    inWords: string;
  } {
    const rates = this.getBillingRates();
    const hasPaperItems = Boolean(c.paperItems && c.paperItems.length > 0);

    // Compute Additional Duties total from additionalDutiesJson (__slots or flat map)
    let additionalDutiesTotal = 0;
    if (c.additionalDutiesJson) {
      const sets = this.getPriceSets(c.collegeId);
      const matchedSet =
        sets.find((s) => s.id === c.priceSetId) ||
        sets.find((s) => s.isDefault) ||
        sets[0];
      const rules = parsePdfRules(matchedSet?.rulesJson);
      const slotMap = parseAdditionalDutySlots(c.additionalDutiesJson);
      const flatMap = parseAdditionalDuties(c.additionalDutiesJson);
      const allKeys = new Set([...Object.keys(flatMap), ...Object.keys(slotMap)]);
      for (const roleKey of allKeys) {
        const slots = slotMap[roleKey];
        if (slots && slots.length > 0) {
          for (const slot of slots) {
            const cnt = Number(slot.count) || 0;
            if (cnt <= 0) continue;
            const rate = resolveRoleRateFromRules(rules, roleKey, {
              curriculumType: slot.curriculum || c.curriculumType || "Non-NEP",
              programLevel: slot.level || c.programLevel || "UG",
              examHours: slot.hours || c.examHours || "3h",
              creditTier: c.creditTier || "over2",
              isExternal: c.isExternal,
            });
            additionalDutiesTotal += cnt * rate;
          }
        } else {
          const cnt = Number(flatMap[roleKey]) || 0;
          if (cnt <= 0) continue;
          const rate = resolveRoleRateFromRules(rules, roleKey, {
            curriculumType: c.curriculumType || "Non-NEP",
            programLevel: c.programLevel || "UG",
            examHours: c.examHours || "3h",
            creditTier: c.creditTier || "over2",
            isExternal: c.isExternal,
          });
          additionalDutiesTotal += cnt * rate;
        }
      }
    }

    if (c.roleType === "moderator" || c.roleType === "external") {
      const modRate = Number(c.paperRate) || rates.moderationRate;
      const travRate = Number(c.travelRate) || rates.travelAllowanceRate;
      const cpRate = Number(c.capRate) || rates.capAllowanceRate;
      const papers = hasPaperItems
        ? c.paperItems!.reduce(
          (acc, it) =>
            acc +
            (Number(it.theoryCount ?? it.count) || 0) *
            (Number(it.theoryRate ?? it.rate) || modRate),
          0,
        )
        : (Number(c.paperCount) || 0) * modRate;
      const travel = (Number(c.travelDays) || 0) * travRate;
      const cap = (Number(c.capDays) || 0) * cpRate;
      const other = Number(c.otherAmount) || 0;
      const total = Math.round(papers + travel + cap + additionalDutiesTotal + other);
      return { total, inWords: numberToWords(total) };
    }

    const effectiveSr = Number(c.attendedSeniorSupDays) || Number(c.assignedSeniorSupDays) || 0;
    const effectiveJr = Number(c.attendedJuniorSupDays) || Number(c.assignedJuniorSupDays) || 0;
    const sr =
      effectiveSr *
      (Number(c.seniorSupRate) || rates.seniorSupRate);
    const jr =
      effectiveJr *
      (Number(c.juniorSupRate) || rates.juniorSupRate);

    let paper =
      (Number(c.paperCount) || 0) *
      (Number(c.paperRate) || rates.theoryAssessmentRate);
    let tw = (Number(c.twCount) || 0) * (Number(c.twRate) || rates.twRate);
    let practical =
      (Number(c.practicalCount) || 0) *
      (Number(c.practicalRate) || rates.practicalRate || rates.owpRate);
    let oral =
      (Number(c.oralCount) || 0) *
      (Number(c.oralRate) || rates.oralRate || rates.owpRate);
    let projectOral =
      (Number(c.projectOralCount) || 0) *
      (Number(c.projectOralRate) || rates.projectOralRate || 25);
    let meRemun =
      (Number(c.meCount) || 0) * (Number(c.meRate) || rates.meRate || 100);
    let owp = (Number(c.owpCount) || 0) * (Number(c.owpRate) || rates.owpRate);
    let tt = (Number(c.ttCount) || 0) * (Number(c.ttRate) || rates.ttRate);

    if (hasPaperItems) {
      paper = c.paperItems!.reduce((acc, it) => {
        const r = it.theoryRate || it.rate || rates.theoryAssessmentRate;
        const cnt = Number(it.theoryCount ?? it.count) || 0;
        return acc + cnt * r;
      }, 0);
      tw = c.paperItems!.reduce((acc, it) => {
        const r = it.twRate || rates.twRate;
        const cnt = Number(it.twCount) || 0;
        return acc + cnt * r;
      }, 0);
      practical = c.paperItems!.reduce((acc, it) => {
        const r =
          it.practicalRate ||
          rates.practicalRate ||
          it.owpRate ||
          rates.owpRate;
        const cnt =
          it.practicalCount !== undefined
            ? Number(it.practicalCount)
            : it.oralCount === undefined
              ? Number(it.owpCount) || 0
              : 0;
        return acc + cnt * r;
      }, 0);
      oral = c.paperItems!.reduce((acc, it) => {
        const r = it.oralRate || rates.oralRate || it.owpRate || rates.owpRate;
        const cnt = Number(it.oralCount) || 0;
        return acc + cnt * r;
      }, 0);
      projectOral = c.paperItems!.reduce((acc, it) => {
        const r = it.projectOralRate || rates.projectOralRate || 25;
        const cnt = Number(it.projectOralCount) || 0;
        return acc + cnt * r;
      }, 0);
      meRemun = c.paperItems!.reduce((acc, it) => {
        const r = it.meRate || rates.meRate || 100;
        const cnt = Number(it.meCount) || 0;
        return acc + cnt * r;
      }, 0);
      tt = c.paperItems!.reduce((acc, it) => {
        const r = it.ttRate || rates.ttRate;
        const cnt = Number(it.ttCount) || 0;
        return acc + cnt * r;
      }, 0);
      owp = 0;
    }

    const other = Number(c.otherAmount) || 0;
    const total = Math.round(
      sr +
      jr +
      paper +
      tw +
      practical +
      oral +
      projectOral +
      meRemun +
      owp +
      tt +
      additionalDutiesTotal +
      other,
    );
    return {
      total,
      inWords: numberToWords(total),
    };
  },

  saveStaffClaim(claim: StaffClaimResponse, collegeId?: string): StaffClaimResponse {
    const cid = getBillingCollegeId(collegeId || claim.collegeId);
    const claimToSave = { ...claim, collegeId: cid };
    const list = this.getStaffClaims(undefined, cid);
    const idx = list.findIndex(
      (c) =>
        c.id === claimToSave.id ||
        (c.staffId &&
          claimToSave.staffId &&
          c.staffId.toLowerCase() === claimToSave.staffId.toLowerCase() &&
          ((claimToSave.dutyChartId && c.dutyChartId === claimToSave.dutyChartId) ||
            (claimToSave.examId && c.examId === claimToSave.examId))),
    );
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...claimToSave };
    } else {
      list.unshift(claimToSave);
    }
    localStorage.setItem(getScopedStorageKey(STAFF_CLAIMS_KEY, cid), JSON.stringify(list));
    return claimToSave;
  },

  saveStaffClaims(claims: StaffClaimResponse[], collegeId?: string): StaffClaimResponse[] {
    const cid = getBillingCollegeId(collegeId);
    const list = this.getStaffClaims(undefined, cid);
    claims.forEach((claim) => {
      const claimToSave = { ...claim, collegeId: cid };
      const idx = list.findIndex(
        (c) =>
          c.id === claimToSave.id ||
          (c.token && claimToSave.token && c.token.trim() === claimToSave.token.trim()) ||
          (c.staffId &&
            claimToSave.staffId &&
            c.staffId.toLowerCase() === claimToSave.staffId.toLowerCase() &&
            ((claimToSave.dutyChartId && c.dutyChartId && c.dutyChartId.trim().toLowerCase() === claimToSave.dutyChartId.trim().toLowerCase()) ||
              (claimToSave.examId && c.examId && c.examId.trim().toLowerCase() === claimToSave.examId.trim().toLowerCase()))),
      );
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...claimToSave };
      } else {
        list.unshift(claimToSave);
      }
    });
    localStorage.setItem(getScopedStorageKey(STAFF_CLAIMS_KEY, cid), JSON.stringify(list));
    return claims;
  },

  submitStaffClaim(
    token: string,
    updates: Partial<StaffClaimResponse>,
  ): StaffClaimResponse {
    const claim = this.getStaffClaimByToken(token);
    if (!claim) {
      throw new Error("Claim not found for the provided token.");
    }
    if (claim.status === "APPROVED") {
      throw new Error(
        "This response has already been approved by Admin and is closed for further editing.",
      );
    }

    const { total, inWords } = this.calculateClaimTotal({
      ...claim,
      ...updates,
    });

    const updatedClaim: StaffClaimResponse = {
      ...claim,
      ...updates,
      grandTotal: total,
      amountInWords: inWords,
      status: "SUBMITTED",
      submittedAt: new Date().toISOString(),
    };

    this.saveStaffClaim(updatedClaim);
    return updatedClaim;
  },

  updateClaimByAdmin(
    claimId: string,
    updates: Partial<StaffClaimResponse>,
  ): StaffClaimResponse {
    const claim = this.getStaffClaimById(claimId);
    if (!claim) {
      throw new Error("Claim not found.");
    }

    const { total, inWords } = this.calculateClaimTotal({
      ...claim,
      ...updates,
    });

    const updatedClaim: StaffClaimResponse = {
      ...claim,
      ...updates,
      grandTotal: total,
      amountInWords: inWords,
    };

    this.saveStaffClaim(updatedClaim);
    return updatedClaim;
  },

  approveClaimByAdmin(
    claimId: string,
    approvedBy: string,
    collegeId?: string,
  ): { claim: StaffClaimResponse; bill: StaffBill } {
    const claim = this.getStaffClaimById(claimId, collegeId);
    if (!claim) {
      throw new Error("Claim not found.");
    }

    const isMod = claim.isExternal || (claim.roleType || "").toLowerCase() === "moderator" || (claim.roleType || "").toLowerCase() === "external";
    const billType = isMod ? "MOD" : "STAFF";
    const expectedPrefix = isMod ? "MOD/" : "STF/";
    const hasValidBillNo = claim.savedBillNo && claim.savedBillNo.startsWith(expectedPrefix);
    const billNo = (hasValidBillNo && claim.savedBillNo) ? claim.savedBillNo : this.getNextBillNo(billType, collegeId);
    const approvedAt = new Date().toISOString();

    const { total, inWords } = this.calculateClaimTotal(claim);

    // Update claim to APPROVED
    const updatedClaim: StaffClaimResponse = {
      ...claim,
      collegeId: claim.collegeId || collegeId,
      status: "APPROVED",
      approvedAt,
      approvedBy: approvedBy || "Admin",
      savedBillNo: billNo,
      grandTotal: total,
      amountInWords: inWords,
    };
    this.saveStaffClaim(updatedClaim, collegeId);

    // Also create and save formal StaffBill record for records & printing
    const staffBill: StaffBill = {
      id: claim.savedBillId || claim.id,
      collegeId: claim.collegeId || collegeId,
      billNo,
      date: new Date().toISOString().split("T")[0],
      ayid: claim.ayid,
      examTitle: claim.sessionName || claim.examTitle || "Semester Examination",
      dutyChartId: claim.dutyChartId || undefined,
      examId: claim.examId || undefined,
      staffId: claim.staffId,
      staffName: claim.staffName,
      department: claim.department,
      employeeCode: claim.employeeCode,
      bankAccNo: claim.bankAccNo,
      bankName: claim.bankName,
      ifscCode: claim.ifscCode,
      leaveDays: claim.leaveDays,
      leaveDatesAndReason: claim.leaveDatesAndReason,
      claimId: claim.id,
      approvedAt,

      seniorSupDays: claim.attendedSeniorSupDays || claim.assignedSeniorSupDays || 0,
      seniorSupRate: claim.seniorSupRate || 250,
      seniorSupDates: claim.assignedSeniorSupDates,
      seniorSupTotal: (claim.attendedSeniorSupDays || claim.assignedSeniorSupDays || 0) * (claim.seniorSupRate || 250),

      juniorSupDays: claim.attendedJuniorSupDays || claim.assignedJuniorSupDays || 0,
      juniorSupRate: claim.juniorSupRate || 150,
      juniorSupDates: claim.assignedJuniorSupDates,
      juniorSupTotal: (claim.attendedJuniorSupDays || claim.assignedJuniorSupDays || 0) * (claim.juniorSupRate || 150),

      assessmentItems:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems
          : claim.paperCount > 0
            ? [
              {
                id: "assess-" + claim.id,
                subject: claim.paperSubject || "Theory Paper",
                semester: claim.paperSemester || "Sem-3",
                rate: claim.paperRate,
                count: claim.paperCount,
                total: claim.paperCount * claim.paperRate,
              },
            ]
            : [],
      assessmentTotal:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems.reduce((acc, it) => acc + (it.total || 0), 0)
          : claim.paperCount * claim.paperRate,

      owpItems:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems
            .filter((it) => (it.practicalCount || it.owpCount || 0) > 0)
            .map((it) => ({
              id: "pr-" + it.id,
              subject: it.subject || "Practical Exam",
              semester: it.semester || "Sem-3",
              rate: it.practicalRate || it.owpRate || claim.owpRate || 10,
              count:
                it.practicalCount !== undefined
                  ? it.practicalCount
                  : it.owpCount || 0,
              total:
                (it.practicalCount !== undefined
                  ? it.practicalCount
                  : it.owpCount || 0) *
                (it.practicalRate || it.owpRate || claim.owpRate || 10),
            }))
          : claim.owpCount > 0
            ? [
              {
                id: "owp-" + claim.id,
                subject: claim.owpSubject || "Practical Exam",
                semester: claim.owpSemester || "Sem-3",
                rate: claim.owpRate,
                count: claim.owpCount,
                total: claim.owpCount * claim.owpRate,
              },
            ]
            : [],
      owpTotal:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems.reduce(
            (acc, it) =>
              acc +
              (it.practicalCount !== undefined
                ? it.practicalCount
                : it.owpCount || 0) *
              (it.practicalRate || it.owpRate || claim.owpRate || 10),
            0,
          )
          : claim.owpCount * claim.owpRate,

      oralItems:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems
            .filter((it) => (it.oralCount || 0) > 0)
            .map((it) => ({
              id: "oral-" + it.id,
              subject: it.subject || "Oral Exam",
              semester: it.semester || claim.paperSemester || "",
              rate: it.oralRate || it.owpRate || claim.owpRate || 10,
              count: it.oralCount || 0,
              total:
                (it.oralCount || 0) *
                (it.oralRate || it.owpRate || claim.owpRate || 10),
            }))
          : [],
      oralTotal:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems.reduce(
            (acc, it) =>
              acc +
              (it.oralCount || 0) *
              (it.oralRate || it.owpRate || claim.owpRate || 10),
            0,
          )
          : 0,

      projectOralItems:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems
            .filter((it) => (it.projectOralCount || 0) > 0)
            .map((it) => ({
              id: "proj-oral-" + it.id,
              subject: it.subject || "Project Oral",
              semester: it.semester || claim.paperSemester || "",
              rate: it.projectOralRate || 25,
              count: it.projectOralCount || 0,
              total: (it.projectOralCount || 0) * (it.projectOralRate || 25),
            }))
          : [],
      projectOralTotal:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems.reduce(
            (acc, it) =>
              acc + (it.projectOralCount || 0) * (it.projectOralRate || 25),
            0,
          )
          : 0,

      meItems:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems
            .filter((it) => (it.meCount || 0) > 0)
            .map((it) => ({
              id: "me-" + it.id,
              subject: it.subject || "Remuneration for M.E.",
              semester: it.semester || claim.paperSemester || "",
              rate: it.meRate || 100,
              count: it.meCount || 0,
              total: (it.meCount || 0) * (it.meRate || 100),
            }))
          : [],
      meTotal:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems.reduce(
            (acc, it) => acc + (it.meCount || 0) * (it.meRate || 100),
            0,
          )
          : 0,

      twItems:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems
            .filter((it) => (it.twCount || 0) > 0)
            .map((it) => ({
              id: "tw-" + it.id,
              subject: it.subject || claim.twSubject || "",
              semester: it.semester || claim.paperSemester || "",
              rate: it.twRate || claim.twRate || 6,
              count: it.twCount || 0,
              total: (it.twCount || 0) * (it.twRate || claim.twRate || 6),
            }))
          : claim.twCount > 0
            ? [
              {
                id: "tw-" + claim.id,
                subject: claim.twSubject || "",
                semester: claim.paperSemester || "",
                rate: claim.twRate,
                count: claim.twCount,
                total: claim.twCount * claim.twRate,
              },
            ]
            : [],
      twTotal:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems.reduce(
            (acc, it) =>
              acc + (it.twCount || 0) * (it.twRate || claim.twRate || 6),
            0,
          )
          : claim.twCount * claim.twRate,

      ttItems:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems
            .filter((it) => (it.ttCount || 0) > 0)
            .map((it) => ({
              id: "tt-" + it.id,
              subject: it.subject || claim.ttSubject || "",
              semester: it.semester || claim.paperSemester || "",
              rate: it.ttRate || claim.ttRate || 4,
              count: it.ttCount || 0,
              total: (it.ttCount || 0) * (it.ttRate || claim.ttRate || 4),
            }))
          : claim.ttCount > 0
            ? [
              {
                id: "tt-" + claim.id,
                subject: claim.ttSubject || "",
                semester: claim.paperSemester || "",
                rate: claim.ttRate,
                count: claim.ttCount,
                total: claim.ttCount * claim.ttRate,
              },
            ]
            : [],
      ttTotal:
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems.reduce(
            (acc, it) =>
              acc + (it.ttCount || 0) * (it.ttRate || claim.ttRate || 4),
            0,
          )
          : claim.ttCount * claim.ttRate,

      otherDescription: claim.otherDescription,
      otherAmount: claim.otherAmount,

      grandTotal: total,
      amountInWords: inWords,
      createdAt: approvedAt,
    };

    this.saveStaffBill(staffBill, collegeId);

    if (claim.roleType === "moderator" || claim.roleType === "external") {
      const rates = this.getBillingRates(collegeId);
      const modRate = Number(claim.paperRate) || rates.moderationRate;
      const modItems: BillItem[] =
        claim.paperItems && claim.paperItems.length > 0
          ? claim.paperItems
            .filter(
              (it) =>
                (Number(it.theoryCount ?? it.count) || 0) > 0 || it.subject,
            )
            .map((it) => {
              const cnt = Number(it.theoryCount ?? it.count) || 0;
              const r = Number(it.theoryRate ?? it.rate) || modRate;
              return {
                id: it.id || "mod-" + claim.id,
                subject:
                  it.subject || claim.paperSubject || "",
                semester: it.semester || claim.paperSemester || "",
                rate: r,
                count: cnt,
                total: cnt * r,
              };
            })
          : claim.paperCount > 0
            ? [
              {
                id: "mod-" + claim.id,
                subject: claim.paperSubject || "",
                semester: claim.paperSemester || "",
                rate: modRate,
                count: claim.paperCount,
                total: claim.paperCount * modRate,
              },
            ]
            : [];

      const modBill: ModeratorBill = {
        id: claim.savedBillId || claim.id,
        collegeId: claim.collegeId || collegeId,
        billNo,
        date: new Date().toISOString().split("T")[0],
        ayid: claim.ayid,
        examTitle: claim.sessionName || claim.examTitle || "",
        dutyChartId: claim.dutyChartId || undefined,
        examId: claim.examId || undefined,
        moderatorName: claim.staffName,
        moderatorType: claim.roleType === "external" ? "external" : "internal",
        collegeName: claim.visitingCollegeName || claim.collegeName || "",
        city: claim.city || "",
        branch: claim.department || "",
        preparedBy: approvedBy || "Exam Office",
        bankAccNo: claim.bankAccNo,
        bankName: claim.bankName,
        ifscCode: claim.ifscCode,
        moderationItems: modItems,
        moderationTotal: modItems.reduce((acc, it) => acc + (it.total || 0), 0),
        travelItems:
          claim.travelDays && claim.travelDays > 0
            ? [
              {
                id: "t-" + claim.id,
                description: "Travel Allowance (Conveyance)",
                rate: claim.travelRate || 200,
                days: claim.travelDays,
                total: (claim.travelDays || 0) * (claim.travelRate || 200),
              },
            ]
            : [],
        travelTotal: (claim.travelDays || 0) * (claim.travelRate || 200),
        capItems:
          claim.capDays && claim.capDays > 0
            ? [
              {
                id: "c-" + claim.id,
                description: "Central Assessment Program (CAP) Allowance",
                rate: claim.capRate || 175,
                days: claim.capDays,
                total: (claim.capDays || 0) * (claim.capRate || 175),
              },
            ]
            : [],
        capTotal: (claim.capDays || 0) * (claim.capRate || 175),
        otherItems:
          claim.otherAmount && claim.otherAmount > 0
            ? [
              {
                id: "o-" + claim.id,
                description: claim.otherDescription || "Other Allowances",
                rate: claim.otherAmount,
                days: 1,
                total: claim.otherAmount,
              },
            ]
            : [],
        otherTotal: claim.otherAmount || 0,
        grandTotal: total,
        amountInWords: inWords,
        createdAt: approvedAt,
      };
      this.saveModeratorBill(modBill, collegeId);
    }

    return { claim: updatedClaim, bill: staffBill };
  },

  embedPaperMetaInAdditionalDutiesJson(
    additionalDutiesJson: string | undefined,
    paperItems: BillItem[] | undefined,
    isTeaching?: boolean,
  ): string | undefined {
    const hasItems = Boolean(paperItems && paperItems.length > 0);
    if (!hasItems && typeof isTeaching !== "boolean") return additionalDutiesJson;
    let obj: Record<string, any> = {};
    if (additionalDutiesJson) {
      try {
        const parsed = JSON.parse(additionalDutiesJson);
        if (parsed && typeof parsed === "object") obj = parsed;
      } catch {
        obj = {};
      }
    }
    if (hasItems) {
      obj.__paperMeta = paperItems!.map((it) => ({
        curriculumType: it.curriculumType,
        programLevel: it.programLevel,
        examHours: it.examHours,
        theoryRate: it.theoryRate ?? it.rate,
        twRate: it.twRate,
        practicalRate: it.practicalRate,
        oralRate: it.oralRate,
        projectOralRate: it.projectOralRate,
        meRate: it.meRate,
        owpRate: it.owpRate,
        ttRate: it.ttRate,
        total: it.total,
      }));
    }
    if (typeof isTeaching === "boolean") {
      obj.__isTeaching = isTeaching;
    }
    return JSON.stringify(obj);
  },

  extractIsTeachingFromAdditionalDutiesJson(
    additionalDutiesJson?: string | null,
  ): boolean | undefined {
    if (!additionalDutiesJson) return undefined;
    try {
      const obj = JSON.parse(additionalDutiesJson);
      if (obj && typeof obj === "object" && typeof obj.__isTeaching === "boolean") {
        return obj.__isTeaching;
      }
      return undefined;
    } catch {
      return undefined;
    }
  },

  extractPaperMetaFromAdditionalDutiesJson(
    additionalDutiesJson?: string | null,
  ): Array<Partial<BillItem>> {
    if (!additionalDutiesJson) return [];
    try {
      const obj = JSON.parse(additionalDutiesJson);
      if (!obj || typeof obj !== "object" || !Array.isArray(obj.__paperMeta)) {
        return [];
      }
      return obj.__paperMeta;
    } catch {
      return [];
    }
  },

  mapApiClaimToResponse(apiClaim: any): StaffClaimResponse {
    const paperMeta = this.extractPaperMetaFromAdditionalDutiesJson(
      apiClaim.additionalDutiesJson,
    );
    const paperItems: BillItem[] = (apiClaim.paperItems || []).map(
      (it: any, idx: number) => {
        const meta = paperMeta[idx] || {};
        return {
          id: it.id ? String(it.id) : ensureValidGuid(),
          subject: it.subjectName || it.subject || "",
          semester: it.semester || "Sem-3",
          curriculumType: it.curriculumType || meta.curriculumType || undefined,
          programLevel: it.programLevel || meta.programLevel || undefined,
          examHours: it.examHours || meta.examHours || undefined,
          count: it.theoryCount ?? it.count ?? 0,
          rate: meta.theoryRate ?? it.theoryRate ?? it.rate ?? 16,
          total: meta.total ?? it.itemSubtotal ?? it.total ?? 0,
          theoryCount: it.theoryCount,
          theoryRate: meta.theoryRate ?? it.theoryRate,
          twCount: it.twCount,
          twRate: meta.twRate ?? it.twRate,
          practicalCount: it.practicalCount,
          practicalRate: meta.practicalRate ?? it.practicalRate,
          oralCount: it.oralCount,
          oralRate: meta.oralRate ?? it.oralRate,
          projectOralCount: it.projectOralCount,
          projectOralRate: meta.projectOralRate ?? it.projectOralRate,
          meCount: it.meCount,
          meRate: meta.meRate ?? it.meRate,
          owpCount: it.owpCount,
          owpRate: meta.owpRate ?? it.owpRate,
          ttCount: it.ttCount,
          ttRate: meta.ttRate ?? it.ttRate,
        };
      },
    );

    const res: StaffClaimResponse = {
      id: String(apiClaim.id),
      token: apiClaim.token || "",
      dutyChartId: apiClaim.dutyChartId ? String(apiClaim.dutyChartId) : "",
      sessionName: apiClaim.sessionName || "Semester Examination",
      ayid: apiClaim.ayid ? String(apiClaim.ayid) : undefined,
      staffId: apiClaim.staffId ? String(apiClaim.staffId) : "",
      staffName: apiClaim.staffName || "",
      employeeCode: apiClaim.employeeCode || "",
      department: apiClaim.department || "",
      designation: apiClaim.designation || "",
      isTeaching:
        typeof apiClaim.isTeaching === "boolean"
          ? apiClaim.isTeaching
          : this.extractIsTeachingFromAdditionalDutiesJson(apiClaim.additionalDutiesJson),
      email: apiClaim.email || "",
      phone: apiClaim.phone || "",
      collegeName: apiClaim.visitingCollegeName || "",
      visitingCollegeName: apiClaim.visitingCollegeName || "",
      city: apiClaim.city || "",
      isExternal: !!apiClaim.isExternal,
      assignedSeniorSupDays: Number(apiClaim.assignedSeniorSupDays) || 0,
      assignedSeniorSupDates: apiClaim.assignedSeniorSupDates || "",
      assignedJuniorSupDays: Number(apiClaim.assignedJuniorSupDays) || 0,
      assignedJuniorSupDates: apiClaim.assignedJuniorSupDates || "",
      roleType:
        apiClaim.roleType || (apiClaim.isExternal ? "external" : "supervisor"),
      curriculumType: apiClaim.curriculumType || "Non-NEP",
      programLevel: apiClaim.programLevel || "UG",
      examHours: apiClaim.examHours || "3h",
      creditTier: apiClaim.creditTier || "over2",
      assignedRolesJson: apiClaim.assignedRolesJson || undefined,
      additionalDutiesJson: apiClaim.additionalDutiesJson || undefined,
      travelDays: Number(apiClaim.travelDays) || 0,
      travelRate: Number(apiClaim.travelRate) || 200,
      travelDates: apiClaim.travelDates || "",
      capDays: Number(apiClaim.capDays) || 0,
      capRate: Number(apiClaim.capRate) || 175,
      leaveDays: Number(apiClaim.leaveDays) || 0,
      leaveDatesAndReason: apiClaim.leaveDatesAndReason || "",
      attendedSeniorSupDays: Number(apiClaim.attendedSeniorSupDays) || 0,
      seniorSupRate: Number(apiClaim.seniorSupRate) || 250,
      attendedJuniorSupDays: Number(apiClaim.attendedJuniorSupDays) || 0,
      juniorSupRate: Number(apiClaim.juniorSupRate) || 150,
      paperCount:
        Number(apiClaim.paperCount) ||
        paperItems.reduce((acc, it) => acc + (it.theoryCount ?? 0), 0),
      paperSubject:
        apiClaim.paperSubject ||
        paperItems
          .map((it) => it.subject)
          .filter(Boolean)
          .join(", "),
      paperSemester:
        apiClaim.paperSemester || paperItems[0]?.semester || "Sem-3",
      paperRate: Number(apiClaim.paperRate) || 16,
      paperItems,
      twCount:
        Number(apiClaim.twCount) ||
        paperItems.reduce((acc, it) => acc + (it.twCount ?? 0), 0),
      twSubject: "Term Work",
      twRate: Number(apiClaim.twRate) || 6,
      practicalCount:
        Number(apiClaim.practicalCount) ||
        paperItems.reduce((acc, it) => acc + (it.practicalCount ?? 0), 0),
      practicalRate: Number(apiClaim.practicalRate) || 10,
      oralCount:
        Number(apiClaim.oralCount) ||
        paperItems.reduce((acc, it) => acc + (it.oralCount ?? 0), 0),
      oralRate: Number(apiClaim.oralRate) || 10,
      projectOralCount:
        Number(apiClaim.projectOralCount) ||
        paperItems.reduce((acc, it) => acc + (it.projectOralCount ?? 0), 0),
      projectOralRate: Number(apiClaim.projectOralRate) || 25,
      meCount:
        Number(apiClaim.meCount) ||
        paperItems.reduce((acc, it) => acc + (it.meCount ?? 0), 0),
      meRate: Number(apiClaim.meRate) || 100,
      owpCount: Number(apiClaim.owpCount) || 0,
      owpSubject: "Oral / Practical",
      owpSemester: "Sem-3",
      owpRate: Number(apiClaim.owpRate) || 10,
      ttCount:
        Number(apiClaim.ttCount) ||
        paperItems.reduce((acc, it) => acc + (it.ttCount ?? 0), 0),
      ttSubject: "Internal Test",
      ttRate: Number(apiClaim.ttRate) || 4,
      otherAmount: Number(apiClaim.otherAmount) || 0,
      otherDescription: apiClaim.otherDescription || "",
      bankAccNo: apiClaim.bankAccNo || "",
      bankName: apiClaim.bankName || "",
      ifscCode: apiClaim.ifscCode || "",
      grandTotal: Number(apiClaim.grandTotal) || 0,
      amountInWords: apiClaim.amountInWords || "",
      status: (apiClaim.status as ClaimStatus) || "NOT_SENT",
      sentAt: apiClaim.sentAt,
      submittedAt: apiClaim.submittedAt,
      approvedAt: apiClaim.approvedAt,
      approvedBy: apiClaim.approvedBy,
      savedBillNo: apiClaim.savedBillNo,
      savedBillId: apiClaim.id ? String(apiClaim.id) : undefined,
      remarks: apiClaim.remarks,
      adminRemarks: apiClaim.adminRemarks,
      priceSetId: apiClaim.priceSetId ? String(apiClaim.priceSetId) : undefined,
      priceSetName: apiClaim.priceSetName || undefined,
      showPricingToStaff: apiClaim.showPricingToStaff ?? true,
    };

    // If priceSetId or priceSetName is missing or rates need matching, resolve against known price sets
    try {
      const availableSets = this.getPriceSets();
      const sr = Number(res.seniorSupRate) || 0;
      const jr = Number(res.juniorSupRate) || 0;
      const pr = Number(res.paperRate) || 0;

      let resolvedMatch: BillingPriceSet | undefined;

      // 1. If explicit rates exist, find by rate
      if (sr > 0 || jr > 0) {
        resolvedMatch = availableSets.find((s) => {
          const supMatch = (sr === 0 || s.seniorSupRate === sr) && (jr === 0 || s.juniorSupRate === jr);
          if (!supMatch) return false;
          if (pr > 0 && s.theoryAssessmentRate && s.moderationRate) {
            return s.theoryAssessmentRate === pr || s.moderationRate === pr;
          }
          return true;
        });
      }

      // 2. If not matched by rate, match by ID
      if (!resolvedMatch && res.priceSetId) {
        const idLower = String(res.priceSetId).trim().toLowerCase();
        resolvedMatch = availableSets.find(
          (s) =>
            s.id?.toLowerCase() === idLower ||
            (idLower === "pset_standard_ug" && s.name.toLowerCase().includes("standard")) ||
            (idLower === "pset_pg_master" && s.name.toLowerCase().includes("pg")) ||
            (idLower === "pset_external_visiting" && s.name.toLowerCase().includes("external"))
        );
      }

      // 3. Match by Name
      if (!resolvedMatch && res.priceSetName) {
        const nameLower = res.priceSetName.trim().toLowerCase();
        resolvedMatch = availableSets.find(
          (s) => s.name?.trim().toLowerCase() === nameLower
        );
      }

      if (resolvedMatch) {
        res.priceSetId = resolvedMatch.id;
        res.priceSetName = resolvedMatch.name;
        res.showPricingToStaff = resolvedMatch.showPricingToStaff;
      }
    } catch {
      // Fallback
    }

    if (!res.grandTotal || res.grandTotal <= 0) {
      const calc = this.calculateClaimTotal(res);
      if (calc.total > 0) {
        res.grandTotal = calc.total;
        res.amountInWords = calc.inWords;
      }
    }

    return res;
  },

  async fetchClaimsFromApi(
    dutyChartId?: string,
    collegeId?: string,
    ayid?: string,
  ): Promise<StaffClaimResponse[]> {
    const cid = getBillingCollegeId(collegeId);
    try {
      const params: Record<string, string> = {};
      if (dutyChartId) params.dutyChartId = dutyChartId;
      if (cid && cid !== "global") params.collegeId = cid;
      if (ayid) params.ayid = ayid;

      const response = await apiClient.get<StaffClaimResponse[]>(
        "/Billing/claims",
        { params },
      );
      if (response.data && Array.isArray(response.data)) {
        const mapped = response.data.map((c) => ({
          ...this.mapApiClaimToResponse(c),
          collegeId: cid,
        }));
        this.saveStaffClaims(mapped, cid);
        return mapped;
      }
    } catch (err) {
      console.warn(
        "Could not fetch claims from backend API, using local storage cache:",
        err,
      );
    }
    return this.getStaffClaims(dutyChartId, cid);
  },

  async submitClaimToApi(
    token: string,
    updates: Partial<StaffClaimResponse>,
  ): Promise<StaffClaimResponse> {
    const existing =
      this.getStaffClaimByToken(token) || (updates as StaffClaimResponse);
    const { total, inWords } = this.calculateClaimTotal({
      ...existing,
      ...updates,
    });
    const fullClaim: StaffClaimResponse = {
      ...existing,
      ...updates,
      grandTotal: total,
      amountInWords: inWords,
      status: "SUBMITTED",
      submittedAt: new Date().toISOString(),
    };

    const rawItems = updates.paperItems || existing.paperItems || [];
    fullClaim.additionalDutiesJson = this.embedPaperMetaInAdditionalDutiesJson(
      fullClaim.additionalDutiesJson,
      rawItems,
    );

    const paperItems = rawItems.map(
      (it) => ({
        id: ensureValidGuid(it.id),
        claimId: toNullableGuid(fullClaim.id) || undefined,
        subjectName: it.subject || "",
        semester: it.semester || "Sem-3",
        examHours: it.examHours || fullClaim.examHours || "3h",
        theoryCount: Number(it.theoryCount ?? it.count) || 0,
        theoryRate: Number(it.theoryRate ?? it.rate) || 16,
        twCount: Number(it.twCount) || 0,
        twRate: Number(it.twRate) || 6,
        practicalCount:
          it.practicalCount !== undefined
            ? Number(it.practicalCount)
            : Number(it.owpCount) || 0,
        practicalRate: Number(it.practicalRate ?? it.owpRate) || 10,
        oralCount: Number(it.oralCount) || 0,
        oralRate: Number(it.oralRate ?? it.owpRate) || 10,
        projectOralCount: Number(it.projectOralCount) || 0,
        projectOralRate: Number(it.projectOralRate) || 25,
        meCount: Number(it.meCount) || 0,
        meRate: Number(it.meRate) || 100,
        owpCount: Number(it.owpCount) || 0,
        owpRate: Number(it.owpRate) || 10,
        ttCount: Number(it.ttCount) || 0,
        ttRate: Number(it.ttRate) || 4,
        itemSubtotal: Number(it.total) || 0,
      }),
    );

    try {
      const response = await apiClient.post<StaffClaimResponse>(
        `/Billing/claims/submit/${encodeURIComponent(token.trim())}`,
        {
          claim: {
            priceSetId:
              this.resolvePriceSetGuid(fullClaim.priceSetId) ||
              toNullableGuid(fullClaim.priceSetId) ||
              undefined,
            seniorSupRate: fullClaim.seniorSupRate || undefined,
            juniorSupRate: fullClaim.juniorSupRate || undefined,
            travelRate: fullClaim.travelRate || undefined,
            capRate: fullClaim.capRate || undefined,
            showPricingToStaff: fullClaim.showPricingToStaff,
            leaveDays: fullClaim.leaveDays || 0,
            leaveDatesAndReason: fullClaim.leaveDatesAndReason || "",
            attendedSeniorSupDays: fullClaim.attendedSeniorSupDays || 0,
            attendedJuniorSupDays: fullClaim.attendedJuniorSupDays || 0,
            travelDays: fullClaim.travelDays || 0,
            capDays: fullClaim.capDays || 0,
            paperCount: fullClaim.paperCount || 0,
            paperSubject: fullClaim.paperSubject || "",
            paperSemester: fullClaim.paperSemester || "Sem-3",
            twCount: fullClaim.twCount || 0,
            practicalCount: fullClaim.practicalCount || 0,
            oralCount: fullClaim.oralCount || 0,
            projectOralCount: fullClaim.projectOralCount || 0,
            meCount: fullClaim.meCount || 0,
            owpCount: fullClaim.owpCount || 0,
            ttCount: fullClaim.ttCount || 0,
            otherAmount: fullClaim.otherAmount || 0,
            otherDescription: fullClaim.otherDescription || "",
            bankAccNo: fullClaim.bankAccNo || "",
            bankName: fullClaim.bankName || "",
            ifscCode: fullClaim.ifscCode || "",
            remarks: fullClaim.remarks || "",
            curriculumType: fullClaim.curriculumType || "Non-NEP",
            programLevel: fullClaim.programLevel || "UG",
            examHours: fullClaim.examHours || "3h",
            creditTier: fullClaim.creditTier || "over2",
            assignedRolesJson: fullClaim.assignedRolesJson,
            additionalDutiesJson: fullClaim.additionalDutiesJson,
            grandTotal: fullClaim.grandTotal,
            amountInWords: fullClaim.amountInWords,
          },
          paperItems,
        },
      );

      if (response.data) {
        const mapped = this.mapApiClaimToResponse(response.data);
        // Preserve per-item curriculum/level/hours and client-computed grandTotal if API omitted additionalDutiesTotal
        const mergedItems = (mapped.paperItems || []).map((it, idx) => {
          const src = (updates.paperItems || existing.paperItems || [])[idx];
          return src
            ? {
                ...it,
                curriculumType: it.curriculumType || src.curriculumType,
                programLevel: it.programLevel || src.programLevel,
                examHours: it.examHours || src.examHours,
              }
            : it;
        });
        const mergedMapped: StaffClaimResponse = {
          ...mapped,
          paperItems: mergedItems.length > 0 ? mergedItems : mapped.paperItems,
          additionalDutiesJson: mapped.additionalDutiesJson || fullClaim.additionalDutiesJson,
          grandTotal: Math.max(Number(mapped.grandTotal) || 0, Number(fullClaim.grandTotal) || 0),
          amountInWords:
            (Number(mapped.grandTotal) || 0) >= (Number(fullClaim.grandTotal) || 0) && mapped.amountInWords
              ? mapped.amountInWords
              : fullClaim.amountInWords,
        };
        this.saveStaffClaim(mergedMapped);
        return mergedMapped;
      }
    } catch (err) {
      console.warn(
        "Could not submit claim via API, saving to local storage fallback:",
        err,
      );
    }

    this.saveStaffClaim(fullClaim);
    return fullClaim;
  },

  async updateClaimByAdminToApi(
    claimId: string,
    updates: Partial<StaffClaimResponse>,
  ): Promise<StaffClaimResponse> {
    const existing =
      this.getStaffClaimById(claimId) || (updates as StaffClaimResponse);
    const { total, inWords } = this.calculateClaimTotal({
      ...existing,
      ...updates,
    });
    const fullClaim: StaffClaimResponse = {
      ...existing,
      ...updates,
      grandTotal: total,
      amountInWords: inWords,
    };

    const rawItems = updates.paperItems || existing.paperItems || [];
    fullClaim.additionalDutiesJson = this.embedPaperMetaInAdditionalDutiesJson(
      fullClaim.additionalDutiesJson,
      rawItems,
    );

    const paperItems = rawItems.map(
      (it) => ({
        id: ensureValidGuid(it.id),
        claimId: toNullableGuid(fullClaim.id) || undefined,
        subjectName: it.subject || "",
        semester: it.semester || "Sem-3",
        examHours: it.examHours || fullClaim.examHours || "3h",
        theoryCount: Number(it.theoryCount ?? it.count) || 0,
        theoryRate: Number(it.theoryRate ?? it.rate) || 16,
        twCount: Number(it.twCount) || 0,
        twRate: Number(it.twRate) || 6,
        practicalCount:
          it.practicalCount !== undefined
            ? Number(it.practicalCount)
            : Number(it.owpCount) || 0,
        practicalRate: Number(it.practicalRate ?? it.owpRate) || 10,
        oralCount: Number(it.oralCount) || 0,
        oralRate: Number(it.oralRate ?? it.owpRate) || 10,
        projectOralCount: Number(it.projectOralCount) || 0,
        projectOralRate: Number(it.projectOralRate) || 25,
        meCount: Number(it.meCount) || 0,
        meRate: Number(it.meRate) || 100,
        owpCount: Number(it.owpCount) || 0,
        owpRate: Number(it.owpRate) || 10,
        ttCount: Number(it.ttCount) || 0,
        ttRate: Number(it.ttRate) || 4,
        itemSubtotal: Number(it.total) || 0,
      }),
    );

    try {
      const response = await apiClient.put<StaffClaimResponse>(
        `/Billing/claims/${claimId}`,
        {
          claim: {
            id: toNullableGuid(fullClaim.id) || toNullableGuid(claimId) || undefined,
            collegeId: toNullableGuid(fullClaim.collegeId) || undefined,
            token: fullClaim.token || undefined,
            dutyChartId: toNullableGuid(fullClaim.dutyChartId) || undefined,
            staffId: toNullableGuid(fullClaim.staffId) || undefined,
            ayid: toNullableGuid(fullClaim.ayid) || undefined,
            priceSetId:
              this.resolvePriceSetGuid(fullClaim.priceSetId) ||
              toNullableGuid(fullClaim.priceSetId) ||
              undefined,
            sessionName: fullClaim.sessionName || undefined,
            status: fullClaim.status || "SUBMITTED",
            showPricingToStaff: fullClaim.showPricingToStaff ?? true,
            employeeCode: fullClaim.employeeCode || "",
            department: fullClaim.department || "",
            designation: fullClaim.designation || "",
            email: fullClaim.email || "",
            phone: fullClaim.phone || "",
            staffName: fullClaim.staffName,
            roleType: fullClaim.roleType || "supervisor",
            isExternal: !!fullClaim.isExternal,
            visitingCollegeName: fullClaim.visitingCollegeName || "",
            city: fullClaim.city || "",
            leaveDays: fullClaim.leaveDays || 0,
            leaveDatesAndReason: fullClaim.leaveDatesAndReason || "",
            attendedSeniorSupDays: fullClaim.attendedSeniorSupDays || 0,
            seniorSupRate: fullClaim.seniorSupRate || 250,
            attendedJuniorSupDays: fullClaim.attendedJuniorSupDays || 0,
            juniorSupRate: fullClaim.juniorSupRate || 150,
            travelDays: fullClaim.travelDays || 0,
            travelRate: fullClaim.travelRate || 200,
            capDays: fullClaim.capDays || 0,
            capRate: fullClaim.capRate || 175,
            otherAmount: fullClaim.otherAmount || 0,
            otherDescription: fullClaim.otherDescription || "",
            bankAccNo: fullClaim.bankAccNo || "",
            bankName: fullClaim.bankName || "",
            ifscCode: fullClaim.ifscCode || "",
            paperCount: Number(fullClaim.paperCount) || 0,
            paperSubject: fullClaim.paperSubject || "",
            paperSemester: fullClaim.paperSemester || "Sem-3",
            twCount: Number(fullClaim.twCount) || 0,
            practicalCount: Number(fullClaim.practicalCount) || 0,
            oralCount: Number(fullClaim.oralCount) || 0,
            projectOralCount: Number(fullClaim.projectOralCount) || 0,
            meCount: Number(fullClaim.meCount) || 0,
            owpCount: Number(fullClaim.owpCount) || 0,
            ttCount: Number(fullClaim.ttCount) || 0,
            curriculumType: fullClaim.curriculumType || "Non-NEP",
            programLevel: fullClaim.programLevel || "UG",
            examHours: fullClaim.examHours || "3h",
            creditTier: fullClaim.creditTier || "over2",
            assignedRolesJson: fullClaim.assignedRolesJson,
            additionalDutiesJson: fullClaim.additionalDutiesJson,
            grandTotal: fullClaim.grandTotal,
            amountInWords: fullClaim.amountInWords,
            adminRemarks: fullClaim.adminRemarks || "",
          },
          paperItems,
        },
      );

      if (response.data) {
        const mapped = this.mapApiClaimToResponse(response.data);
        const mergedMapped: StaffClaimResponse = {
          ...mapped,
          grandTotal: Math.max(Number(mapped.grandTotal) || 0, Number(fullClaim.grandTotal) || 0),
          amountInWords:
            (Number(mapped.grandTotal) || 0) >= (Number(fullClaim.grandTotal) || 0) && mapped.amountInWords
              ? mapped.amountInWords
              : fullClaim.amountInWords,
        };
        this.saveStaffClaim(mergedMapped);
        return mergedMapped;
      }
    } catch (err) {
      console.warn("Could not update claim via API, saving locally:", err);
    }

    this.saveStaffClaim(fullClaim);
    return fullClaim;
  },

  async approveClaimInApi(
    claimId: string,
    approvedBy?: string,
    appUrl?: string,
    collegeId?: string,
  ): Promise<{ claim: StaffClaimResponse; bill: StaffBill }> {
    try {
      const approver = encodeURIComponent(approvedBy || "Admin");
      const clientUrl = encodeURIComponent(appUrl || window.location.origin);
      const response = await apiClient.post<StaffClaimResponse>(
        `/Billing/claims/${claimId}/approve?approvedBy=${approver}&appUrl=${clientUrl}`,
      );
      if (response.data) {
        const mapped = this.mapApiClaimToResponse(response.data);
        const { claim: localApproved, bill } = this.approveClaimByAdmin(
          claimId,
          approvedBy || "Admin",
          collegeId,
        );

        // Ensure database-assigned official bill number strictly takes precedence over local counter
        const officialBillNo = mapped.savedBillNo || bill.billNo || localApproved.savedBillNo || "";
        bill.billNo = officialBillNo;
        this.saveStaffBill(bill, collegeId);

        const finalApproved: StaffClaimResponse = {
          ...localApproved,
          ...mapped,
          collegeId: mapped.collegeId || localApproved.collegeId || collegeId,
          // Retain local duties, paper items, counts, rates, and attendance if API response lacked them:
          paperItems: (mapped.paperItems && mapped.paperItems.length > 0)
            ? mapped.paperItems
            : (localApproved.paperItems || []),
          attendedSeniorSupDays: mapped.attendedSeniorSupDays || localApproved.attendedSeniorSupDays || localApproved.assignedSeniorSupDays || 0,
          attendedJuniorSupDays: mapped.attendedJuniorSupDays || localApproved.attendedJuniorSupDays || localApproved.assignedJuniorSupDays || 0,
          assignedSeniorSupDays: mapped.assignedSeniorSupDays || localApproved.assignedSeniorSupDays || 0,
          assignedJuniorSupDays: mapped.assignedJuniorSupDays || localApproved.assignedJuniorSupDays || 0,
          assignedSeniorSupDates: mapped.assignedSeniorSupDates || localApproved.assignedSeniorSupDates || "",
          assignedJuniorSupDates: mapped.assignedJuniorSupDates || localApproved.assignedJuniorSupDates || "",
          seniorSupRate: mapped.seniorSupRate || localApproved.seniorSupRate || 250,
          juniorSupRate: mapped.juniorSupRate || localApproved.juniorSupRate || 150,
          paperCount: mapped.paperCount || localApproved.paperCount || 0,
          paperRate: mapped.paperRate || localApproved.paperRate || 16,
          paperSubject: mapped.paperSubject || localApproved.paperSubject || "",
          paperSemester: mapped.paperSemester || localApproved.paperSemester || "Sem-3",
          twCount: mapped.twCount || localApproved.twCount || 0,
          twRate: mapped.twRate || localApproved.twRate || 6,
          practicalCount: mapped.practicalCount ?? localApproved.practicalCount ?? 0,
          practicalRate: mapped.practicalRate || localApproved.practicalRate || 10,
          oralCount: mapped.oralCount || localApproved.oralCount || 0,
          oralRate: mapped.oralRate || localApproved.oralRate || 10,
          projectOralCount: mapped.projectOralCount || localApproved.projectOralCount || 0,
          projectOralRate: mapped.projectOralRate || localApproved.projectOralRate || 25,
          meCount: mapped.meCount || localApproved.meCount || 0,
          meRate: mapped.meRate || localApproved.meRate || 100,
          owpCount: mapped.owpCount || localApproved.owpCount || 0,
          owpRate: mapped.owpRate || localApproved.owpRate || 10,
          ttCount: mapped.ttCount || localApproved.ttCount || 0,
          ttRate: mapped.ttRate || localApproved.ttRate || 4,
          travelDays: mapped.travelDays || localApproved.travelDays || 0,
          travelRate: mapped.travelRate || localApproved.travelRate || 200,
          travelDates: mapped.travelDates || localApproved.travelDates || "",
          capDays: mapped.capDays || localApproved.capDays || 0,
          capRate: mapped.capRate || localApproved.capRate || 175,
          otherAmount: mapped.otherAmount || localApproved.otherAmount || 0,
          otherDescription: mapped.otherDescription || localApproved.otherDescription || "",
          bankAccNo: mapped.bankAccNo || localApproved.bankAccNo || "",
          bankName: mapped.bankName || localApproved.bankName || "",
          ifscCode: mapped.ifscCode || localApproved.ifscCode || "",
          status: "APPROVED",
          savedBillNo: officialBillNo,
          grandTotal:
            localApproved.grandTotal && localApproved.grandTotal > 0
              ? localApproved.grandTotal
              : mapped.grandTotal,
          amountInWords: localApproved.amountInWords || mapped.amountInWords,
        };
        this.saveStaffClaim(finalApproved, collegeId);
        return { claim: finalApproved, bill };
      }
    } catch (err) {
      console.warn("Could not approve claim via API, approving locally:", err);
    }

    return this.approveClaimByAdmin(claimId, approvedBy || "Admin", collegeId);
  },

  async saveClaimsToApi(
    claims: StaffClaimResponse[],
    collegeId?: string,
    throwOnError = false,
  ): Promise<StaffClaimResponse[]> {
    if (!claims || claims.length === 0) return [];
    const cid = getBillingCollegeId(collegeId);

    const mappedClaims = claims.map((c) => {
      const validId = toNullableGuid(c.id) || ensureValidGuid();
      const items = (c.paperItems || []).map((it) => ({
        id: ensureValidGuid(it.id),
        claimId: validId,
        subjectName: (it.subject || (it as unknown as { subjectName?: string }).subjectName || "Theory Paper").slice(0, 150),
        semester: (it.semester || "Sem-3").slice(0, 30),
        theoryCount: Number(it.theoryCount ?? it.count) || 0,
        theoryRate: Number(it.theoryRate ?? it.rate) || 16,
        twCount: Number(it.twCount) || 0,
        twRate: Number(it.twRate) || 6,
        practicalCount:
          it.practicalCount !== undefined
            ? Number(it.practicalCount)
            : Number(it.owpCount) || 0,
        practicalRate: Number(it.practicalRate ?? it.owpRate) || 10,
        oralCount: Number(it.oralCount) || 0,
        oralRate: Number(it.oralRate ?? it.owpRate) || 10,
        projectOralCount: Number(it.projectOralCount) || 0,
        projectOralRate: Number(it.projectOralRate) || 25,
        meCount: Number(it.meCount) || 0,
        meRate: Number(it.meRate) || 100,
        owpCount: Number(it.owpCount) || 0,
        owpRate: Number(it.owpRate) || 10,
        ttCount: Number(it.ttCount) || 0,
        ttRate: Number(it.ttRate) || 4,
        itemSubtotal: Number((it as unknown as { itemSubtotal?: number }).itemSubtotal ?? it.total) || 0,
      }));

      return {
        id: validId,
        collegeId: toNullableGuid(c.collegeId || (cid !== "global" ? cid : null)),
        token: (c.token && c.token.trim()) ? c.token.trim().slice(0, 100) : BillingService.generateClaimToken(),
        dutyChartId: toNullableGuid(c.dutyChartId),
        staffId: toNullableGuid(c.staffId),
        priceSetId: this.resolvePriceSetGuid(c.priceSetId, cid) || toNullableGuid(c.priceSetId),
        ayid: toNullableGuid(c.ayid),
        sessionName: (c.sessionName || "Semester Examination").slice(0, 150),
        staffName: (c.staffName || "").slice(0, 200),
        employeeCode: (c.employeeCode || "").slice(0, 50),
        department: (c.department || "").slice(0, 100),
        designation: (c.designation || "").slice(0, 100),
        email: (c.email || "").slice(0, 150),
        phone: c.phone?.trim() ? c.phone.trim().slice(0, 30) : null,
        roleType: (c.roleType || "supervisor").slice(0, 30),
        isExternal: !!c.isExternal,
        visitingCollegeName: c.visitingCollegeName ? c.visitingCollegeName.slice(0, 200) : null,
        city: c.city ? c.city.slice(0, 100) : null,
        assignedSeniorSupDays: Number(c.assignedSeniorSupDays) || 0,
        attendedSeniorSupDays: Number(c.attendedSeniorSupDays) || 0,
        seniorSupRate: Number(c.seniorSupRate) || 250,
        assignedSeniorSupDates: c.assignedSeniorSupDates ? c.assignedSeniorSupDates.slice(0, 200) : null,
        assignedJuniorSupDays: Number(c.assignedJuniorSupDays) || 0,
        attendedJuniorSupDays: Number(c.attendedJuniorSupDays) || 0,
        juniorSupRate: Number(c.juniorSupRate) || 150,
        assignedJuniorSupDates: c.assignedJuniorSupDates ? c.assignedJuniorSupDates.slice(0, 200) : null,
        travelDays: Number(c.travelDays) || 0,
        travelRate: Number(c.travelRate) || 200,
        travelDates: c.travelDates ? c.travelDates.slice(0, 200) : null,
        capDays: Number(c.capDays) || 0,
        capRate: Number(c.capRate) || 175,
        otherAmount: Number(c.otherAmount) || 0,
        otherDescription: c.otherDescription ? c.otherDescription.slice(0, 500) : null,
        bankAccNo: (c.bankAccNo || "").slice(0, 50),
        bankName: (c.bankName || "").slice(0, 100),
        ifscCode: (c.ifscCode || "").slice(0, 30),
        status: (c.status || "NOT_SENT").slice(0, 30),
        sentAt: toNullableDate(c.sentAt),
        submittedAt: toNullableDate(c.submittedAt),
        approvedAt: toNullableDate(c.approvedAt),
        approvedBy: c.approvedBy ? c.approvedBy.slice(0, 100) : null,
        savedBillNo: c.savedBillNo ? c.savedBillNo.slice(0, 50) : null,
        remarks: c.remarks ? c.remarks.slice(0, 500) : null,
        adminRemarks: c.adminRemarks ? c.adminRemarks.slice(0, 500) : null,
        paperCount: Number(c.paperCount) || 0,
        paperSubject: c.paperSubject || "",
        paperSemester: c.paperSemester || "Sem-3",
        twCount: Number(c.twCount) || 0,
        practicalCount: Number(c.practicalCount) || 0,
        oralCount: Number(c.oralCount) || 0,
        projectOralCount: Number(c.projectOralCount) || 0,
        meCount: Number(c.meCount) || 0,
        owpCount: Number(c.owpCount) || 0,
        ttCount: Number(c.ttCount) || 0,
        showPricingToStaff: c.showPricingToStaff !== undefined ? c.showPricingToStaff : true,
        curriculumType: c.curriculumType || "Non-NEP",
        programLevel: c.programLevel || "UG",
        examHours: c.examHours || "3h",
        creditTier: c.creditTier || "over2",
        assignedRolesJson: c.assignedRolesJson || null,
        additionalDutiesJson: c.additionalDutiesJson || null,
        grandTotal: Number(c.grandTotal) || 0,
        amountInWords: (c.amountInWords || "").slice(0, 300),
        paperItems: items,
      };
    });

    try {
      const response = await apiClient.post<StaffClaimResponse[]>(
        "/Billing/claims/save-batch",
        mappedClaims,
      );
      if (response.data && Array.isArray(response.data)) {
        const saved = response.data.map((c) => ({
          ...this.mapApiClaimToResponse(c),
          collegeId: cid,
        }));
        this.saveStaffClaims(saved, cid);
        return saved;
      }
    } catch (err) {
      const errMsg = getBillingErrorMessage(err);
      console.warn("Could not batch save claims to API, saved locally:", errMsg, err);
      if (throwOnError) {
        throw new Error(errMsg);
      }
    }

    this.saveStaffClaims(claims, cid);
    return claims;
  },

  getBillingAppUrl(): string {
    return getBillingAppUrl();
  },

  getBillingErrorMessage(err: unknown, fallback?: string): string {
    return getBillingErrorMessage(err, fallback);
  },

  // Claim Portal & OTP methods (backend contracts)
  async openClaimPortal(token: string): Promise<ClaimPortalInfo> {
    try {
      const response = await apiClient.post<unknown>(
        `/Billing/claims/${encodeURIComponent(token.trim())}/open`,
        {},
      );
      const data = isRecord(response.data) ? response.data : {};
      const rawClaim = data.Claim ?? data.claim ??
        (data.token || data.Token ? data : undefined);
      const claim = isRecord(rawClaim)
        ? this.mapApiClaimToResponse(rawClaim)
        : undefined;
      const staffName = data.StaffName ?? data.staffName;
      const roleType = data.RoleType ?? data.roleType;
      const sessionName = data.SessionName ?? data.sessionName;
      const maskedEmail = data.MaskedEmail ?? data.maskedEmail;
      const status = data.Status ?? data.status;
      const message = data.Message ?? data.message;
      return {
        Exists:
          (typeof data.Exists === "boolean" ? data.Exists : undefined) ??
          (typeof data.exists === "boolean" ? data.exists : undefined) ??
          !!claim,
        StaffName:
          (typeof staffName === "string" ? staffName : undefined) ??
          claim?.staffName ??
          "",
        RoleType:
          (typeof roleType === "string" ? roleType : undefined) ??
          claim?.roleType ??
          "supervisor",
        SessionName:
          (typeof sessionName === "string" ? sessionName : undefined) ??
          claim?.sessionName ??
          "",
        MaskedEmail: typeof maskedEmail === "string" ? maskedEmail : "",
        Status:
          (typeof status === "string" ? status : undefined) ??
          (claim ? "OK" : "NOT_FOUND"),
        IsSubmitted:
          (typeof data.IsSubmitted === "boolean" ? data.IsSubmitted : undefined) ??
          (typeof data.isSubmitted === "boolean" ? data.isSubmitted : undefined) ??
          claim?.status === "SUBMITTED",
        IsApproved:
          (typeof data.IsApproved === "boolean" ? data.IsApproved : undefined) ??
          (typeof data.isApproved === "boolean" ? data.isApproved : undefined) ??
          claim?.status === "APPROVED",
        IsOtpVerified:
          (typeof data.IsOtpVerified === "boolean" ? data.IsOtpVerified : undefined) ??
          (typeof data.isOtpVerified === "boolean" ? data.isOtpVerified : undefined) ??
          false,
        Claim: claim,
        Message: typeof message === "string" ? message : undefined,
      };
    } catch (err: unknown) {
      const error = isRecord(err) ? err : {};
      const response = isRecord(error.response) ? error.response : {};
      const data = isRecord(response.data) ? response.data : {};
      const serverMessage = data.Message ?? data.message ?? data.title;
      const transportMessage = err instanceof Error ? err.message : undefined;
      const message =
        (typeof serverMessage === "string" ? serverMessage : undefined) ??
        transportMessage ??
        "The claim service could not be reached.";
      console.warn(
        "Could not open claim portal via API:",
        response.status,
        Object.keys(data).length ? data : error.code,
      );
      return {
        Exists: false,
        Status: "ERROR",
        Message: message,
        StaffName: "",
        RoleType: "supervisor",
        SessionName: "",
        MaskedEmail: "",
        IsSubmitted: false,
        IsApproved: false,
        IsOtpVerified: false,
      };
    }
  },

  async sendClaimOtp(token: string): Promise<ClaimOtpResult> {
    try {
      const response = await apiClient.post<{
        Success?: boolean;
        success?: boolean;
        MaskedEmail?: string;
        maskedEmail?: string;
        Message?: string;
        message?: string;
      }>(
        `/Billing/claims/${encodeURIComponent(token.trim())}/send-otp`,
      );
      return {
        Success: response.data?.Success ?? response.data?.success ?? true,
        MaskedEmail: response.data?.MaskedEmail ?? response.data?.maskedEmail ?? "",
        Message:
          response.data?.Message ??
          response.data?.message ??
          "A verification code has been emailed to your address.",
      };
    } catch (err: any) {
      const data = err?.response?.data;
      const message =
        data?.Message ??
        data?.message ??
        data?.title ??
        (data?.errors ? JSON.stringify(data.errors) : undefined) ??
        err?.message ??
        "Failed to send OTP";
      console.warn("Could not send OTP via API:", err?.response?.status, data);
      return { Success: false, MaskedEmail: "", Message: message };
    }
  },

  // async verifyClaimOtp(
  //   token: string,
  //   code: string,
  // ): Promise<VerifyClaimOtpResult> {
  //   try {
  //     // const response = await apiClient.post<VerifyClaimOtpResult>(
  //     //   `/Billing/claims/${token}/verify-otp`,
  //     //   { Code: code },
  //     // );
  //     const response = await apiClient.post(
  //       `/Billing/claims/${encodeURIComponent(token.trim())}/verify-otp`,
  //       { code },
  //     );
  //     return (
  //       response.data || {
  //         Success: false,
  //         Verified: false,
  //         Message: "Invalid or expired code",
  //       }
  //     );
  //   } catch (err) {
  //     console.warn("Could not verify OTP via API:", err);
  //     return {
  //       Success: false,
  //       Verified: false,
  //       Message: "Failed to verify OTP",
  //     };
  //   }
  // },

  async verifyClaimOtp(
    token: string,
    code: string,
  ): Promise<VerifyClaimOtpResult> {
    try {
      const { data } = await apiClient.post(
        `/Billing/claims/${encodeURIComponent(token.trim())}/verify-otp`,
        { code: code.trim() },
      );
      return {
        Success: data?.Success ?? data?.success ?? false,
        Verified: data?.Verified ?? data?.verified ?? false,
        Message: data?.Message ?? data?.message ?? "",
        Claim: data?.Claim ?? data?.claim,
      };
    } catch (err: any) {
      const d = err?.response?.data;
      const msg =
        d?.message ??
        d?.Message ??
        (d?.errors ? JSON.stringify(d.errors) : d?.title) ??
        "Failed to verify OTP";
      console.warn("verify-otp failed:", err?.response?.status, d);
      return { Success: false, Verified: false, Message: msg };
    }
  },

  async sendClaimEmail(
    claimId: string | null,
    token: string | null,
    appUrl: string,
    email: string | null,
    staffName: string | null,
    roleType?: string | null,
    sessionName?: string | null,
    staffId?: string | null,
    dutyChartId?: string | null,
  ): Promise<ClaimEmailResult> {
    try {
      const response = await apiClient.post<{
        Success?: boolean;
        success?: boolean;
        Message?: string;
        message?: string;
      }>(
        `/Billing/send-claim-email`,
        {
          ClaimId: toNullableGuid(claimId),
          Token: token || null,
          AppUrl: appUrl,
          Email: email || null,
          StaffName: staffName || null,
          RoleType: roleType || null,
          SessionName: sessionName || null,
          StaffId: toNullableGuid(staffId),
          DutyChartId: toNullableGuid(dutyChartId),
        },
      );
      return {
        Success: response.data?.Success ?? response.data?.success ?? false,
        Message:
          response.data?.Message ??
          response.data?.message ??
          "Email service reported failure without an explanation.",
      };
    } catch (err: any) {
      const data = err?.response?.data;
      let message = data?.Message ?? data?.message;
      if (!message && data?.errors && typeof data.errors === "object") {
        const errorList = Object.values(data.errors).flat().filter(Boolean);
        if (errorList.length > 0) {
          message = errorList.join(" | ");
        }
      }
      message = message ?? data?.title ?? err?.message ?? "Failed to send claim email";
      console.warn("Could not send claim email via API:", err?.response?.status, data);
      return { Success: false, Message: message };
    }
  },

  async sendApprovedBillEmail(
    claimIdOrToken: string,
    email?: string,
    appUrl?: string,
    staffName?: string,
  ): Promise<ClaimEmailResult> {
    const cleanId = (claimIdOrToken || "").trim();
    const isGuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        cleanId
      );
    const resolvedUrl = appUrl || getBillingAppUrl();

    try {
      const response = await apiClient.post<{
        Success?: boolean;
        success?: boolean;
        Message?: string;
        message?: string;
      }>(
        `/Billing/claims/${encodeURIComponent(cleanId)}/send-approved-email`,
        {
          Email: email || null,
          AppUrl: resolvedUrl,
        }
      );
      return {
        Success: response.data?.Success ?? response.data?.success ?? true,
        Message:
          response.data?.Message ??
          response.data?.message ??
          "Approved bill email sent successfully.",
      };
    } catch (err: any) {
      if (err?.response?.status === 404) {
        console.info(
          "send-approved-email route returned 404; falling back to universal send-claim-email endpoint."
        );
        return this.sendClaimEmail(
          isGuid ? cleanId : null,
          !isGuid ? cleanId : null,
          resolvedUrl,
          email || null,
          staffName || null
        );
      }
      const errMsg = getBillingErrorMessage(
        err,
        "Failed to send approved bill email"
      );
      console.warn("Could not send approved bill email via API:", errMsg, err);
      return { Success: false, Message: errMsg };
    }
  },

  async sendBatchClaimEmails(
    tokens: string[],
    appUrl: string,
  ): Promise<{ sentCount: number; message: string }> {
    try {
      const response = await apiClient.post<{
        sentCount: number;
        message: string;
      }>(`/Billing/send-claim-email-batch`, {
        ClaimIds: tokens,
        AppUrl: appUrl,
      });
      return {
        sentCount: response.data?.sentCount ?? 0,
        message: response.data?.message ?? "No emails could be dispatched",
      };
    } catch (err) {
      console.warn("Could not send batch claim emails via API:", err);
      return {
        sentCount: 0,
        message: "Server error while sending batch email",
      };
    }
  },

  async stopClaimLinks(params: {
    tokens?: string[];
    claimIds?: string[];
    dutyChartId?: string;
  }): Promise<{ success: boolean; stopped: number; message: string }> {
    try {
      const { data } = await apiClient.post<{
        success: boolean;
        stopped: number;
        message: string;
      }>("/Billing/claims/stop", {
        Tokens: params.tokens,
        ClaimIds: params.claimIds,
        DutyChartId: params.dutyChartId ? toNullableGuid(params.dutyChartId) : null,
      });

      // Update local storage claims cache if present
      const cached = this.getStaffClaims();
      let updatedCount = 0;
      const updatedClaims = cached.map((c: StaffClaimResponse) => {
        const matchToken = params.tokens && params.tokens.includes(c.token);
        const matchId = params.claimIds && params.claimIds.includes(c.id);
        const matchChart = params.dutyChartId && c.dutyChartId === params.dutyChartId;
        if ((matchToken || matchId || matchChart) && c.status !== "APPROVED") {
          updatedCount++;
          return { ...c, status: "STOPPED" as ClaimStatus };
        }
        return c;
      });
      if (updatedCount > 0) {
        this.saveStaffClaims(updatedClaims);
      }

      return data;
    } catch (err: any) {
      console.warn("BillingService.stopClaimLinks error:", err);
      const cached = this.getStaffClaims();
      let stopped = 0;
      const updatedClaims = cached.map((c: StaffClaimResponse) => {
        const matchToken = params.tokens && params.tokens.includes(c.token);
        const matchId = params.claimIds && params.claimIds.includes(c.id);
        const matchChart = params.dutyChartId && c.dutyChartId === params.dutyChartId;
        if ((matchToken || matchId || matchChart) && c.status !== "APPROVED") {
          stopped++;
          return { ...c, status: "STOPPED" as ClaimStatus };
        }
        return c;
      });
      if (stopped > 0) {
        this.saveStaffClaims(updatedClaims);
      }
      return {
        success: true,
        stopped,
        message: stopped > 0 ? `Stopped ${stopped} claim link(s).` : "No active claims stopped.",
      };
    }
  },

  async exportStaffClaimResponsesToExcel(
    claims: StaffClaimResponse[],
    sessionTitle = "Exam Supervision Session",
    fileName = "Staff_Claim_Responses.xlsx",
  ) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Claim Responses");

    // Title Row
    worksheet.mergeCells("A1:T1");
    const titleCell = worksheet.getCell("A1");
    titleCell.value = "EXAMINATION REMUNERATION CLAIM REGISTER";
    titleCell.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" }, // Deep navy
    };
    titleCell.alignment = { vertical: "middle", horizontal: "center" };
    worksheet.getRow(1).height = 34;

    // Subtitle Row
    worksheet.mergeCells("A2:T2");
    const subCell = worksheet.getCell("A2");
    subCell.value = `Supervision Session: ${sessionTitle} | Total Responses: ${claims.length} | Export Date: ${new Date().toLocaleDateString()}`;
    subCell.font = { italic: true, size: 10, color: { argb: "FF1E293B" } };
    subCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
    subCell.alignment = { vertical: "middle", horizontal: "center" };
    worksheet.getRow(2).height = 22;

    // Blank row 3
    worksheet.getRow(3).height = 8;

    // Header columns
    const headers = [
      { header: "Sr No.", key: "srNo", width: 8 },
      { header: "Staff Name", key: "name", width: 24 },
      { header: "Emp Code", key: "code", width: 14 },
      { header: "Department", key: "dept", width: 20 },
      { header: "Designation", key: "designation", width: 20 },
      { header: "Email Address", key: "email", width: 26 },
      { header: "Bank A/C No.", key: "bank", width: 20 },
      { header: "Bank & IFSC", key: "ifsc", width: 22 },
      { header: "Assigned Sr Sup", key: "asSr", width: 15 },
      { header: "Attended Sr Sup", key: "atSr", width: 15 },
      { header: "Assigned Jr Sup", key: "asJr", width: 15 },
      { header: "Attended Jr Sup", key: "atJr", width: 15 },
      { header: "Theory Papers (₹)", key: "theoryAmt", width: 16 },
      { header: "Oral/Practical (₹)", key: "owpAmt", width: 16 },
      { header: "Project Oral (₹)", key: "projectOralAmt", width: 16 },
      { header: "Remun for M.E. (₹)", key: "meAmt", width: 16 },
      { header: "Term Work/TT (₹)", key: "twAmt", width: 16 },
      { header: "Other Allowances", key: "otherAmt", width: 16 },
      { header: "Total Claim (₹)", key: "total", width: 18 },
      { header: "Claim Status", key: "status", width: 16 },
      { header: "Bill No.", key: "billNo", width: 16 },
      { header: "Submitted Date", key: "submittedAt", width: 18 },
    ];

    worksheet.getRow(4).values = headers.map((h) => h.header);
    worksheet.columns = headers.map((h) => ({ key: h.key, width: h.width }));

    const headerRow = worksheet.getRow(4);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F766E" }, // Teal-800
    };
    headerRow.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    headerRow.height = 30;

    let totalClaimSum = 0;

    claims.forEach((c, idx) => {
      totalClaimSum += c.grandTotal || 0;

      const theoryAmt = (c.paperCount || 0) * (c.paperRate || 16);
      const owpAmt = (c.owpCount || 0) * (c.owpRate || 10);
      const twAmt =
        (c.twCount || 0) * (c.twRate || 6) + (c.ttCount || 0) * (c.ttRate || 4);
      const projectOralAmt = c.paperItems
        ? c.paperItems.reduce(
          (acc, it) =>
            acc + (it.projectOralCount || 0) * (it.projectOralRate || 25),
          0,
        )
        : 0;
      const meAmt = c.paperItems
        ? c.paperItems.reduce(
          (acc, it) => acc + (it.meCount || 0) * (it.meRate || 100),
          0,
        )
        : 0;

      const statusLabel =
        c.status === "APPROVED"
          ? "Approved"
          : c.status === "SUBMITTED"
            ? "Response Submitted"
            : c.status === "LINK_SENT"
              ? "Link Sent"
              : "Not Sent";

      const row = worksheet.addRow({
        srNo: idx + 1,
        name: c.staffName,
        code: c.employeeCode || "-",
        dept: c.department || "-",
        designation: c.designation || "-",
        email: c.email || "-",
        bank: c.bankAccNo || "-",
        ifsc: c.ifscCode
          ? `${c.bankName || ""} (${c.ifscCode})`
          : c.bankName || "-",
        asSr: `${c.assignedSeniorSupDays || 0} Days`,
        atSr: `${c.attendedSeniorSupDays || 0} Days (₹${(c.attendedSeniorSupDays || 0) * (c.seniorSupRate || 250)})`,
        asJr: `${c.assignedJuniorSupDays || 0} Sess`,
        atJr: `${c.attendedJuniorSupDays || 0} Sess (₹${(c.attendedJuniorSupDays || 0) * (c.juniorSupRate || 150)})`,
        theoryAmt,
        owpAmt,
        projectOralAmt,
        meAmt,
        twAmt,
        otherAmt: c.otherAmount || 0,
        total: c.grandTotal,
        status: statusLabel,
        billNo: c.savedBillNo || "-",
        submittedAt: c.submittedAt
          ? new Date(c.submittedAt).toLocaleString()
          : "-",
      });

      row.alignment = { vertical: "middle", horizontal: "center" };
      row.getCell("name").alignment = {
        vertical: "middle",
        horizontal: "left",
      };
      row.getCell("total").alignment = {
        vertical: "middle",
        horizontal: "right",
      };

      // Highlight status cell
      const statusCell = row.getCell("status");
      if (c.status === "APPROVED") {
        statusCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD1FAE5" }, // light green
        };
        statusCell.font = { bold: true, color: { argb: "FF065F46" } };
      } else if (c.status === "SUBMITTED") {
        statusCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEF3C7" }, // light yellow
        };
        statusCell.font = { bold: true, color: { argb: "FF92400E" } };
      }
    });

    // Summary Row
    const summaryRow = worksheet.addRow({
      srNo: "TOTAL",
      name: `${claims.length} Staff Claimants`,
      total: totalClaimSum,
      status: `Approved: ${claims.filter((c) => c.status === "APPROVED").length}`,
    });

    summaryRow.font = { bold: true };
    summaryRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE2E8F0" },
    };
    summaryRow.alignment = { vertical: "middle", horizontal: "center" };
    summaryRow.getCell("total").alignment = {
      vertical: "middle",
      horizontal: "right",
    };
    summaryRow.height = 26;

    // Apply borders to all table cells
    worksheet.eachRow((r, rowNumber) => {
      if (rowNumber >= 4) {
        r.eachCell((cell) => {
          cell.border = {
            top: { style: "thin", color: { argb: "FFCBD5E1" } },
            left: { style: "thin", color: { argb: "FFCBD5E1" } },
            bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
            right: { style: "thin", color: { argb: "FFCBD5E1" } },
          };
        });
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    saveAs(blob, fileName);
  },
};
