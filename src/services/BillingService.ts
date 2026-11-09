import * as ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import apiClient from "../api/Client";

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
  return guidRegex.test(val) ? val : null;
}

export type BillRoleType = "supervisor" | "examiner" | "moderator" | "external";

export interface BillItem {
  id: string;
  subject: string;
  semester: string;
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
  billNo: string;
  date: string;
  ayid?: string;
  examTitle: string;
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
  billNo: string;
  date: string;
  ayid?: string;
  examTitle: string;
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

export type ClaimStatus = "NOT_SENT" | "LINK_SENT" | "SUBMITTED" | "APPROVED" | "STOPPED";

export interface StaffClaimResponse {
  id: string; // unique claim id
  token: string; // token for /billing-claim#<token>
  dutyChartId: string; // supervision letter session id
  sessionName: string; // supervision letter session name
  sessionHalf?: string;
  sessionDates?: string;
  examTitle?: string;
  ayid?: string;

  staffId: string;
  staffName: string;
  employeeCode: string;
  department: string;
  designation: string;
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
  name: string;
  description?: string;
  isDefault?: boolean;
  showPricingToStaff: boolean; // toggle: show pricing & multiplied total or duty counts only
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
  getPriceSets(): BillingPriceSet[] {
    try {
      const data = localStorage.getItem(PRICE_SETS_KEY);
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
          return {
            ...fallback,
            ...p,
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
          .map((p) => ({
            id: p.id || ensureValidGuid(),
            name: p.name || "Remuneration Rates",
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
          }));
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

  getDefaultPriceSet(): BillingPriceSet {
    const sets = this.getPriceSets();
    return sets.find((s) => s.isDefault) || sets[0] || DEFAULT_PRICE_SETS[0];
  },

  savePriceSets(sets: BillingPriceSet[]): BillingPriceSet[] {
    const cleaned = sets.filter(
      (s) =>
        s.id !== "pset_duty_verification_only" &&
        !s.name?.toLowerCase().includes("duty verification"),
    );
    localStorage.setItem(PRICE_SETS_KEY, JSON.stringify(cleaned));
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
      });
    }
    return cleaned;
  },

  savePriceSet(priceSet: BillingPriceSet): BillingPriceSet {
    const sets = this.getPriceSets();
    const idx = sets.findIndex((s) => s.id === priceSet.id);
    if (idx >= 0) {
      sets[idx] = priceSet;
    } else {
      sets.push(priceSet);
    }
    this.savePriceSets(sets);
    return priceSet;
  },

  deletePriceSet(id: string): BillingPriceSet[] {
    let sets = this.getPriceSets();
    sets = sets.filter((s) => s.id !== id);
    if (sets.length === 0) {
      sets = DEFAULT_PRICE_SETS.map((p) => ({ ...p }));
    } else if (!sets.some((s) => s.isDefault)) {
      sets[0].isDefault = true;
    }
    this.savePriceSets(sets);
    return sets;
  },

  resetPriceSets(): BillingPriceSet[] {
    localStorage.removeItem(PRICE_SETS_KEY);
    return DEFAULT_PRICE_SETS.map((p) => ({ ...p }));
  },

  // Configurable Remuneration Rates
  getBillingRates(): BillingRates {
    try {
      const data = localStorage.getItem(BILLING_RATES_KEY);
      if (!data) return { ...DEFAULT_BILLING_RATES };
      return { ...DEFAULT_BILLING_RATES, ...JSON.parse(data) };
    } catch {
      return { ...DEFAULT_BILLING_RATES };
    }
  },

  saveBillingRates(rates: BillingRates): BillingRates {
    localStorage.setItem(BILLING_RATES_KEY, JSON.stringify(rates));
    return rates;
  },

  resetBillingRates(): BillingRates {
    localStorage.removeItem(BILLING_RATES_KEY);
    return { ...DEFAULT_BILLING_RATES };
  },

  // Staff Bills
  getStaffBills(): StaffBill[] {
    try {
      const data = localStorage.getItem(STAFF_BILLS_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  saveStaffBill(bill: StaffBill): StaffBill {
    const list = this.getStaffBills();
    const index = list.findIndex(
      (b) =>
        b.id === bill.id ||
        b.billNo.toLowerCase() === bill.billNo.toLowerCase(),
    );
    if (index >= 0) {
      list[index] = { ...bill, id: list[index].id };
    } else {
      list.unshift(bill);
    }
    localStorage.setItem(STAFF_BILLS_KEY, JSON.stringify(list));
    return bill;
  },

  deleteStaffBill(id: string): boolean {
    const list = this.getStaffBills().filter((b) => b.id !== id);
    localStorage.setItem(STAFF_BILLS_KEY, JSON.stringify(list));
    return true;
  },

  getStaffBillByNo(billNo: string): StaffBill | undefined {
    const clean = billNo.trim().toLowerCase();
    return this.getStaffBills().find(
      (b) => b.billNo.trim().toLowerCase() === clean,
    );
  },

  // Moderator Bills
  getModeratorBills(): ModeratorBill[] {
    try {
      const data = localStorage.getItem(MOD_BILLS_KEY);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  saveModeratorBill(bill: ModeratorBill): ModeratorBill {
    const list = this.getModeratorBills();
    const index = list.findIndex(
      (b) =>
        b.id === bill.id ||
        b.billNo.toLowerCase() === bill.billNo.toLowerCase(),
    );
    if (index >= 0) {
      list[index] = { ...bill, id: list[index].id };
    } else {
      list.unshift(bill);
    }
    localStorage.setItem(MOD_BILLS_KEY, JSON.stringify(list));
    return bill;
  },

  deleteModeratorBill(id: string): boolean {
    const list = this.getModeratorBills().filter((b) => b.id !== id);
    localStorage.setItem(MOD_BILLS_KEY, JSON.stringify(list));
    return true;
  },

  getModeratorBillByNo(billNo: string): ModeratorBill | undefined {
    const clean = billNo.trim().toLowerCase();
    return this.getModeratorBills().find(
      (b) => b.billNo.trim().toLowerCase() === clean,
    );
  },

  // Next bill no generator
  getNextBillNo(type: "STAFF" | "MOD"): string {
    const year = new Date().getFullYear();
    const prefix = type === "STAFF" ? `STF/${year}/` : `MOD/${year}/`;
    const list =
      type === "STAFF" ? this.getStaffBills() : this.getModeratorBills();
    let maxNum = 0;
    for (const b of list) {
      if (b.billNo && b.billNo.startsWith(prefix)) {
        const numPart = parseInt(b.billNo.replace(prefix, ""), 10);
        if (!isNaN(numPart) && numPart > maxNum) {
          maxNum = numPart;
        }
      }
    }
    return `${prefix}${String(maxNum + 1).padStart(3, "0")}`;
  },

  generateNextBillNos(type: "STAFF" | "MOD", count: number): string[] {
    const year = new Date().getFullYear();
    const prefix = type === "STAFF" ? `STF/${year}/` : `MOD/${year}/`;
    const list =
      type === "STAFF" ? this.getStaffBills() : this.getModeratorBills();
    let maxNum = 0;
    for (const b of list) {
      if (b.billNo && b.billNo.startsWith(prefix)) {
        const numPart = parseInt(b.billNo.replace(prefix, ""), 10);
        if (!isNaN(numPart) && numPart > maxNum) {
          maxNum = numPart;
        }
      }
    }
    const result: string[] = [];
    for (let i = 1; i <= count; i++) {
      result.push(`${prefix}${String(maxNum + i).padStart(3, "0")}`);
    }
    return result;
  },

  saveStaffBills(bills: StaffBill[]): StaffBill[] {
    const list = this.getStaffBills();
    bills.forEach((bill) => {
      const index = list.findIndex(
        (b) =>
          b.id === bill.id ||
          (bill.billNo && b.billNo.toLowerCase() === bill.billNo.toLowerCase()),
      );
      if (index >= 0) {
        list[index] = { ...bill, id: list[index].id };
      } else {
        list.unshift(bill);
      }
    });
    localStorage.setItem(STAFF_BILLS_KEY, JSON.stringify(list));
    return bills;
  },

  saveModeratorBills(bills: ModeratorBill[]): ModeratorBill[] {
    const list = this.getModeratorBills();
    bills.forEach((bill) => {
      const index = list.findIndex(
        (b) =>
          b.id === bill.id ||
          (bill.billNo && b.billNo.toLowerCase() === bill.billNo.toLowerCase()),
      );
      if (index >= 0) {
        list[index] = { ...bill, id: list[index].id };
      } else {
        list.unshift(bill);
      }
    });
    localStorage.setItem(MOD_BILLS_KEY, JSON.stringify(list));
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

  getStaffClaims(dutyChartId?: string): StaffClaimResponse[] {
    try {
      const data = localStorage.getItem(STAFF_CLAIMS_KEY);
      const list: StaffClaimResponse[] = data ? JSON.parse(data) : [];
      if (dutyChartId) {
        return list.filter((c) => c.dutyChartId === dutyChartId);
      }
      return list;
    } catch {
      return [];
    }
  },

  getStaffClaimByToken(token: string): StaffClaimResponse | undefined {
    const list = this.getStaffClaims();
    const clean = token.trim();
    return list.find((c) => c.token === clean);
  },

  getStaffClaimById(id: string): StaffClaimResponse | undefined {
    const list = this.getStaffClaims();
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
      const total = Math.round(papers + travel + cap + other);
      return { total, inWords: numberToWords(total) };
    }

    const sr =
      (Number(c.attendedSeniorSupDays) || 0) *
      (Number(c.seniorSupRate) || rates.seniorSupRate);
    const jr =
      (Number(c.attendedJuniorSupDays) || 0) *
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
        other,
    );
    return {
      total,
      inWords: numberToWords(total),
    };
  },

  saveStaffClaim(claim: StaffClaimResponse): StaffClaimResponse {
    const list = this.getStaffClaims();
    const idx = list.findIndex(
      (c) =>
        c.id === claim.id ||
        (c.staffId === claim.staffId && c.dutyChartId === claim.dutyChartId),
    );
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...claim };
    } else {
      list.unshift(claim);
    }
    localStorage.setItem(STAFF_CLAIMS_KEY, JSON.stringify(list));
    return claim;
  },

  saveStaffClaims(claims: StaffClaimResponse[]): StaffClaimResponse[] {
    const list = this.getStaffClaims();
    claims.forEach((claim) => {
      const idx = list.findIndex(
        (c) =>
          c.id === claim.id ||
          (c.staffId === claim.staffId && c.dutyChartId === claim.dutyChartId),
      );
      if (idx >= 0) {
        list[idx] = { ...list[idx], ...claim };
      } else {
        list.unshift(claim);
      }
    });
    localStorage.setItem(STAFF_CLAIMS_KEY, JSON.stringify(list));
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
  ): { claim: StaffClaimResponse; bill: StaffBill } {
    const claim = this.getStaffClaimById(claimId);
    if (!claim) {
      throw new Error("Claim not found.");
    }

    const billNo = claim.savedBillNo || this.getNextBillNo("STAFF");
    const approvedAt = new Date().toISOString();

    const { total, inWords } = this.calculateClaimTotal(claim);

    // Update claim to APPROVED
    const updatedClaim: StaffClaimResponse = {
      ...claim,
      status: "APPROVED",
      approvedAt,
      approvedBy: approvedBy || "Admin",
      savedBillNo: billNo,
      grandTotal: total,
      amountInWords: inWords,
    };
    this.saveStaffClaim(updatedClaim);

    // Also create and save formal StaffBill record for records & printing
    const staffBill: StaffBill = {
      id: claim.savedBillId || claim.id,
      billNo,
      date: new Date().toISOString().split("T")[0],
      ayid: claim.ayid,
      examTitle: claim.sessionName || claim.examTitle || "Semester Examination",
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

      seniorSupDays: claim.attendedSeniorSupDays,
      seniorSupRate: claim.seniorSupRate,
      seniorSupDates: claim.assignedSeniorSupDates,
      seniorSupTotal: claim.attendedSeniorSupDays * claim.seniorSupRate,

      juniorSupDays: claim.attendedJuniorSupDays,
      juniorSupRate: claim.juniorSupRate,
      juniorSupDates: claim.assignedJuniorSupDates,
      juniorSupTotal: claim.attendedJuniorSupDays * claim.juniorSupRate,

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
                semester: it.semester || "Sem-3",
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
                semester: it.semester || "Sem-8",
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
                semester: it.semester || "M.E.",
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
                subject: it.subject || "Term Work",
                semester: it.semester || "Sem-3",
                rate: it.twRate || claim.twRate || 6,
                count: it.twCount || 0,
                total: (it.twCount || 0) * (it.twRate || claim.twRate || 6),
              }))
          : claim.twCount > 0
            ? [
                {
                  id: "tw-" + claim.id,
                  subject: claim.twSubject || "Term Work",
                  semester: "Sem-3",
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
                subject: it.subject || "Internal Test",
                semester: it.semester || "Sem-3",
                rate: it.ttRate || claim.ttRate || 4,
                count: it.ttCount || 0,
                total: (it.ttCount || 0) * (it.ttRate || claim.ttRate || 4),
              }))
          : claim.ttCount > 0
            ? [
                {
                  id: "tt-" + claim.id,
                  subject: claim.ttSubject || "Internal Test",
                  semester: "Sem-3",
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

    this.saveStaffBill(staffBill);

    if (claim.roleType === "moderator" || claim.roleType === "external") {
      const rates = this.getBillingRates();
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
                    it.subject || claim.paperSubject || "Moderation Work",
                  semester: it.semester || claim.paperSemester || "Sem-3",
                  rate: r,
                  count: cnt,
                  total: cnt * r,
                };
              })
          : claim.paperCount > 0
            ? [
                {
                  id: "mod-" + claim.id,
                  subject: claim.paperSubject || "Theory Paper",
                  semester: claim.paperSemester || "Sem-3",
                  rate: modRate,
                  count: claim.paperCount,
                  total: claim.paperCount * modRate,
                },
              ]
            : [];

      const modBill: ModeratorBill = {
        id: claim.savedBillId || claim.id,
        billNo,
        date: new Date().toISOString().split("T")[0],
        ayid: claim.ayid,
        examTitle:
          claim.sessionName || claim.examTitle || "Semester Examination",
        moderatorName: claim.staffName,
        moderatorType: claim.roleType === "external" ? "external" : "internal",
        collegeName:
          claim.visitingCollegeName || claim.collegeName || "Pharmacy College",
        city: claim.city || "",
        branch: claim.department || "Exam Cell",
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
      this.saveModeratorBill(modBill);
    }

    return { claim: updatedClaim, bill: staffBill };
  },

  mapApiClaimToResponse(apiClaim: any): StaffClaimResponse {
    const paperItems: BillItem[] = (apiClaim.paperItems || []).map(
      (it: any) => ({
        id: it.id ? String(it.id) : ensureValidGuid(),
        subject: it.subjectName || it.subject || "",
        semester: it.semester || "Sem-3",
        count: it.theoryCount ?? it.count ?? 0,
        rate: it.theoryRate ?? it.rate ?? 16,
        total: it.itemSubtotal ?? it.total ?? 0,
        theoryCount: it.theoryCount,
        theoryRate: it.theoryRate,
        twCount: it.twCount,
        twRate: it.twRate,
        practicalCount: it.practicalCount,
        practicalRate: it.practicalRate,
        oralCount: it.oralCount,
        oralRate: it.oralRate,
        projectOralCount: it.projectOralCount,
        projectOralRate: it.projectOralRate,
        meCount: it.meCount,
        meRate: it.meRate,
        owpCount: it.owpCount,
        owpRate: it.owpRate,
        ttCount: it.ttCount,
        ttRate: it.ttRate,
      }),
    );

    return {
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
      showPricingToStaff: apiClaim.showPricingToStaff ?? true,
    };
  },

  async fetchClaimsFromApi(
    dutyChartId?: string,
  ): Promise<StaffClaimResponse[]> {
    try {
      const params = dutyChartId ? { dutyChartId } : {};
      const response = await apiClient.get<StaffClaimResponse[]>(
        "/Billing/claims",
        { params },
      );
      if (response.data && Array.isArray(response.data)) {
        const mapped = response.data.map((c) => this.mapApiClaimToResponse(c));
        this.saveStaffClaims(mapped);
        return mapped;
      }
    } catch (err) {
      console.warn(
        "Could not fetch claims from backend API, using local storage cache:",
        err,
      );
    }
    return this.getStaffClaims(dutyChartId);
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

    const paperItems = (updates.paperItems || existing.paperItems || []).map(
      (it) => ({
        id: ensureValidGuid(it.id),
        claimId: toNullableGuid(fullClaim.id) || undefined,
        subjectName: it.subject || "",
        semester: it.semester || "Sem-3",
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
          },
          paperItems,
        },
      );

      if (response.data) {
        const mapped = this.mapApiClaimToResponse(response.data);
        this.saveStaffClaim(mapped);
        return mapped;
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

    const paperItems = (updates.paperItems || existing.paperItems || []).map(
      (it) => ({
        id: ensureValidGuid(it.id),
        claimId: toNullableGuid(fullClaim.id) || undefined,
        subjectName: it.subject || "",
        semester: it.semester || "Sem-3",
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
            adminRemarks: fullClaim.adminRemarks || "",
          },
          paperItems,
        },
      );

      if (response.data) {
        const mapped = this.mapApiClaimToResponse(response.data);
        this.saveStaffClaim(mapped);
        return mapped;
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
  ): Promise<{ claim: StaffClaimResponse; bill: StaffBill }> {
    try {
      const approver = encodeURIComponent(approvedBy || "Admin");
      const clientUrl = encodeURIComponent(appUrl || window.location.origin);
      const response = await apiClient.post<StaffClaimResponse>(
        `/Billing/claims/${claimId}/approve?approvedBy=${approver}&appUrl=${clientUrl}`,
      );
      if (response.data) {
        const mapped = this.mapApiClaimToResponse(response.data);
        this.saveStaffClaim(mapped);
        const { bill } = this.approveClaimByAdmin(
          claimId,
          approvedBy || "Admin",
        );
        return { claim: mapped, bill };
      }
    } catch (err) {
      console.warn("Could not approve claim via API, approving locally:", err);
    }

    return this.approveClaimByAdmin(claimId, approvedBy || "Admin");
  },

  async saveClaimsToApi(
    claims: StaffClaimResponse[],
  ): Promise<StaffClaimResponse[]> {
    if (!claims || claims.length === 0) return [];

    const mappedClaims = claims.map((c) => {
      const validId = toNullableGuid(c.id) || ensureValidGuid();
      const items = (c.paperItems || []).map((it) => ({
        id: ensureValidGuid(it.id),
        claimId: validId,
        subjectName: it.subject || "",
        semester: it.semester || "Sem-3",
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
      }));

      return {
        id: validId,
        token: c.token,
        dutyChartId: toNullableGuid(c.dutyChartId),
        staffId: toNullableGuid(c.staffId),
        priceSetId: toNullableGuid(c.priceSetId),
        ayid: toNullableGuid(c.ayid),
        sessionName: c.sessionName || "Semester Examination",
        staffName: c.staffName || "",
        employeeCode: c.employeeCode || "",
        department: c.department || "",
        designation: c.designation || "",
        email: c.email || "",
        phone: c.phone || "",
        roleType: c.roleType || "supervisor",
        isExternal: !!c.isExternal,
        visitingCollegeName: c.visitingCollegeName || "",
        city: c.city || "",
        leaveDays: c.leaveDays || 0,
        leaveDatesAndReason: c.leaveDatesAndReason || "",
        assignedSeniorSupDays: c.assignedSeniorSupDays || 0,
        attendedSeniorSupDays: c.attendedSeniorSupDays || 0,
        seniorSupRate: c.seniorSupRate || 250,
        assignedJuniorSupDays: c.assignedJuniorSupDays || 0,
        attendedJuniorSupDays: c.attendedJuniorSupDays || 0,
        juniorSupRate: c.juniorSupRate || 150,
        travelDays: c.travelDays || 0,
        travelRate: c.travelRate || 200,
        capDays: c.capDays || 0,
        capRate: c.capRate || 175,
        otherAmount: c.otherAmount || 0,
        otherDescription: c.otherDescription || "",
        bankAccNo: c.bankAccNo || "",
        bankName: c.bankName || "",
        ifscCode: c.ifscCode || "",
        status: c.status || "NOT_SENT",
        sentAt: c.sentAt,
        submittedAt: c.submittedAt,
        approvedAt: c.approvedAt,
        approvedBy: c.approvedBy,
        savedBillNo: c.savedBillNo,
        remarks: c.remarks,
        adminRemarks: c.adminRemarks,
        grandTotal: c.grandTotal || 0,
        amountInWords: c.amountInWords || "",
        paperItems: items,
      };
    });

    try {
      const response = await apiClient.post<StaffClaimResponse[]>(
        "/Billing/claims/save-batch",
        mappedClaims,
      );
      if (response.data && Array.isArray(response.data)) {
        const saved = response.data.map((c) => this.mapApiClaimToResponse(c));
        this.saveStaffClaims(saved);
        return saved;
      }
    } catch (err) {
      console.warn("Could not batch save claims to API, saved locally:", err);
    }

    this.saveStaffClaims(claims);
    return claims;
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
