import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import Swal from "sweetalert2";
import {
  AlertCircle,
  ArrowRight,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  FileCheck,
  FileText,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../../components/ui/input-otp";
import {
  BillingService,
  PDF_ROLE_DEFINITIONS,
  getAllRoleDefinitions,
  parsePdfRules,
  parseAssignedRoles,
  resolveSubjectEvalRates,
  resolvePharmacyLabAllowanceRates,
  parseAdditionalDuties,
  parseAdditionalDutySlots,
  resolveRoleRateFromRules,
  resolveTheoryRateFromRules,
  getCurriculumOptions,
  getProgramLevelOptions,
  getExamHourOptions,
  numberToWords,
} from "../../services/BillingService";
import type {
  BillItem,
  BillingRoleKey,
  CurriculumType,
  ProgramLevel,
  ExamHours,
  DutySlotItem,
  CreditTier,
  StaffClaimResponse,
} from "../../services/BillingService";
import BillingClaimPdfModal from "../Staff/Staff Admin/BillingClaimPdfModal";
import collegedetailService from "../../services/collegedetailService";
import apiClient from "../../api/Client";

export default function StaffBillingClaim() {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState("");
  const [claim, setClaim] = useState<StaffClaimResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimLoadError, setClaimLoadError] = useState<string | null>(null);
  const [isLinkExpired, setIsLinkExpired] = useState(false);
  const [expiredMessage, setExpiredMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [collegeBanner, setCollegeBanner] = useState<string | null>(null);

  // Load college banner from College Details form
  useEffect(() => {
    collegedetailService
      .getCollege()
      .then((c) => {
        if (c?.bannerUrl) {
          const path = c.bannerUrl.trim();
          if (/^(data:|blob:|https?:\/\/)/i.test(path)) {
            setCollegeBanner(path);
          } else {
            apiClient
              .get<Blob>("/Files", {
                params: { path },
                responseType: "blob",
              })
              .then((res) => {
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") {
                    setCollegeBanner(reader.result);
                  }
                };
                reader.readAsDataURL(res.data);
              })
              .catch(() => { });
          }
        }
      })
      .catch(() => { });
  }, []);

  // OTP Verification States
  const [isVerified, setIsVerified] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpSuccess, setOtpSuccess] = useState<string | null>(null);
  const otpVerificationInFlight = useRef(false);

  // Countdown for OTP resend cooldown
  useEffect(() => {
    if (otpCooldown <= 0) return;
    const interval = setInterval(() => {
      setOtpCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [otpCooldown]);

  // Form Fields
  const [attendedSeniorSupDays, setAttendedSeniorSupDays] = useState(0);
  const [attendedJuniorSupDays, setAttendedJuniorSupDays] = useState(0);
  const [srSupSlots, setSrSupSlots] = useState<Array<{ curriculum?: CurriculumType; level: ProgramLevel; hours: ExamHours; count: number }>>([
    { level: "UG", hours: "3h", count: 0 },
  ]);
  const [jrSupSlots, setJrSupSlots] = useState<Array<{ curriculum?: CurriculumType; level: ProgramLevel; hours: ExamHours; count: number }>>([
    { level: "UG", hours: "3h", count: 0 },
  ]);
  const [roleHours, setRoleHours] = useState<Record<string, ExamHours>>({});
  const [roleLevels, setRoleLevels] = useState<Record<string, ProgramLevel>>({});
  const [roleSlots, setRoleSlots] = useState<Record<string, DutySlotItem[]>>({});
  const [travelDays, setTravelDays] = useState(0);
  const [capDays, setCapDays] = useState(0);
  const [paperCount, setPaperCount] = useState(0);
  const [paperSubject, setPaperSubject] = useState("");
  const [paperItems, setPaperItems] = useState<BillItem[]>([
    {
      id: "item-1",
      subject: "",
      semester: "Sem-3",
      rate: 16,
      count: 0,
      total: 0,
    },
  ]);
  const [owpCount, setOwpCount] = useState(0);
  const [owpSubject, setOwpSubject] = useState("");
  const [twCount, setTwCount] = useState(0);
  const [otherAmount, setOtherAmount] = useState(0);
  const [otherDescription, setOtherDescription] = useState("");
  const [additionalDuties, setAdditionalDuties] = useState<Record<string, number>>({});
  const [bankAccNo, setBankAccNo] = useState("");
  const [bankName, setBankName] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [remarks, setRemarks] = useState("");

  // Extract token from URL hash or query
  useEffect(() => {
    let t = searchParams.get("token");
    if (!t && window.location.hash) {
      t = window.location.hash.replace(/^#/, "");
    }
    setToken(t || "");
  }, [searchParams]);

  // Load claim by token
  useEffect(() => {
    let isMounted = true;

    async function loadClaimData() {
      if (!token) {
        if (isMounted) setLoading(false);
        return;
      }

      setLoading(true);
      const [sets, pInfo] = await Promise.all([
        BillingService.fetchPriceSetsFromApi(),
        BillingService.openClaimPortal(token),
      ]);

      if (!isMounted) return;

      if (pInfo.IsOtpVerified) {
        setIsVerified(true);
      }

      const activeClaim = pInfo.Claim || null;

      if (activeClaim) {
        setClaimLoadError(null);
        // Look up assigned Price Set or Default Price Set
        const idLower = activeClaim.priceSetId ? String(activeClaim.priceSetId).trim().toLowerCase() : "";
        const sr = activeClaim.seniorSupRate || 0;
        const jr = activeClaim.juniorSupRate || 0;
        const pSet =
          sets.find(
            (s) =>
              s.id?.toLowerCase() === idLower ||
              (idLower === "pset_standard_ug" && s.name.toLowerCase().includes("standard")) ||
              (idLower === "pset_pg_master" && s.name.toLowerCase().includes("pg")) ||
              (idLower === "pset_external_visiting" && s.name.toLowerCase().includes("external"))
          ) ||
          ((sr > 0 || jr > 0)
            ? sets.find((s) => (sr === 0 || s.seniorSupRate === sr) && (jr === 0 || s.juniorSupRate === jr))
            : undefined) ||
          sets.find((s) => s.isDefault) ||
          sets[0] ||
          BillingService.getDefaultPriceSet();

        if (pSet) {
          const pRules = parsePdfRules(pSet.rulesJson);
          const subjEval = resolveSubjectEvalRates(
            pRules,
            activeClaim.curriculumType || "Non-NEP",
            pSet,
            activeClaim.examHours || "3h"
          );
          activeClaim.seniorSupRate = pSet.seniorSupRate;
          activeClaim.juniorSupRate = pSet.juniorSupRate;
          activeClaim.paperRate = subjEval.theoryBooks || pSet.theoryAssessmentRate;
          activeClaim.owpRate = subjEval.practicalRate;
          activeClaim.twRate = subjEval.twRate;
          activeClaim.ttRate = subjEval.ttRate;
          activeClaim.practicalRate = subjEval.practicalRate;
          activeClaim.oralRate = subjEval.oralRate;
          activeClaim.projectOralRate = subjEval.projectOralRate;
          activeClaim.meRate = subjEval.meRate;
          activeClaim.showPricingToStaff = pSet.showPricingToStaff;
        }

        setClaim(activeClaim);
        const initSr = activeClaim.attendedSeniorSupDays || activeClaim.assignedSeniorSupDays || 0;
        const initJr = activeClaim.attendedJuniorSupDays || activeClaim.assignedJuniorSupDays || 0;
        const initLvl = (activeClaim.programLevel as ProgramLevel) || "UG";
        const initHrs = (activeClaim.examHours as ExamHours) || "3h";
        setAttendedSeniorSupDays(initSr);
        setAttendedJuniorSupDays(initJr);
        setSrSupSlots([{ level: initLvl, hours: initHrs, count: initSr }]);
        setJrSupSlots([{ level: initLvl, hours: initHrs, count: initJr }]);
        setTravelDays(activeClaim.travelDays || 0);
        setCapDays(activeClaim.capDays || 0);
        setPaperCount(activeClaim.paperCount || 0);
        setPaperSubject(activeClaim.paperSubject || "");

        const isModClaim = activeClaim.roleType === "moderator" || activeClaim.roleType === "external" || (activeClaim as any).isExternal === true;
        const initialRate = isModClaim
          ? (activeClaim.paperRate || pSet?.moderationRate || 20)
          : (activeClaim.paperRate || pSet?.theoryAssessmentRate || 16);

        if (activeClaim.paperItems && activeClaim.paperItems.length > 0) {
          setPaperItems(activeClaim.paperItems);
        } else if (activeClaim.paperCount > 0 || activeClaim.owpCount > 0 || activeClaim.twCount > 0 || activeClaim.paperSubject) {
          const thCount = activeClaim.paperCount || 0;
          const oCount = activeClaim.owpCount || 0;
          const tCount = activeClaim.twCount || 0;
          const ttCount = activeClaim.ttCount || 0;
          const thRate = initialRate;
          const oRate = pSet?.owpRate || 10;
          const tRate = pSet?.twRate || 6;
          const ttRate = pSet?.ttRate || 4;
          const total = isModClaim
            ? thCount * thRate
            : thCount * thRate + oCount * oRate + tCount * tRate + ttCount * ttRate;

          setPaperItems([
            {
              id: "sub-1",
              subject: activeClaim.paperSubject || "",
              semester: activeClaim.paperSemester || "Sem-3",
              rate: initialRate,
              count: thCount,
              theoryCount: thCount,
              theoryRate: thRate,
              owpCount: oCount,
              owpRate: oRate,
              twCount: tCount,
              twRate: tRate,
              ttCount: ttCount,
              ttRate: ttRate,
              total,
            },
          ]);
        } else {
          setPaperItems([
            {
              id: "sub-1",
              subject: "",
              semester: "Sem-3",
              rate: initialRate,
              count: 0,
              theoryCount: 0,
              theoryRate: initialRate,
              owpCount: 0,
              owpRate: pSet?.owpRate || 10,
              twCount: 0,
              twRate: pSet?.twRate || 6,
              ttCount: 0,
              ttRate: pSet?.ttRate || 4,
              total: 0,
            },
          ]);
        }

        setOwpCount(activeClaim.owpCount || 0);
        setOwpSubject(activeClaim.owpSubject || "");
        setTwCount(activeClaim.twCount || 0);
        setOtherAmount(activeClaim.otherAmount || 0);
        setOtherDescription(activeClaim.otherDescription || "");
        setBankAccNo(activeClaim.bankAccNo || "");
        setBankName(activeClaim.bankName || "");
        setIfscCode(activeClaim.ifscCode || "");
        setRemarks(activeClaim.remarks || "");
      } else if (pInfo.Status === "EXPIRED") {
        setIsLinkExpired(true);
        const expMsg = pInfo.Message || "For security and privacy reasons, this examination remuneration link has expired.";
        setExpiredMessage(expMsg);
        setClaimLoadError(expMsg);
        setClaim({
          id: "",
          token: token,
          staffName: pInfo.StaffName || "Faculty Member",
          roleType: pInfo.RoleType || "supervisor",
          sessionName: pInfo.SessionName || "Supervision Letter Session",
          email: pInfo.MaskedEmail || "",
          status: "EXPIRED",
          grandTotal: 0,
          amountInWords: "",
          collegeName: "",
        } as any);
      } else if (pInfo.Status === "STOPPED") {
        setClaimLoadError(
          pInfo.Message || "This remuneration claim link has been stopped by the exam administrator. Please request a new link from the Exam Section."
        );
        setClaim({
          id: "",
          token: token,
          staffName: pInfo.StaffName || "Faculty Member",
          roleType: pInfo.RoleType || "supervisor",
          sessionName: pInfo.SessionName || "Supervision Letter Session",
          email: pInfo.MaskedEmail || "",
          status: "STOPPED",
          grandTotal: 0,
          amountInWords: "",
          collegeName: "",
        } as any);
      } else if (pInfo.Exists) {
        setClaimLoadError(null);
        setClaim({
          id: "",
          token: token,
          staffName: pInfo.StaffName || "Faculty Member",
          roleType: pInfo.RoleType || "supervisor",
          sessionName: pInfo.SessionName || "Supervision Letter Session",
          email: pInfo.MaskedEmail || "",
          status: (pInfo.Status as any) || "LINK_SENT",
          grandTotal: 0,
          amountInWords: "",
          collegeName: "",
          attendedSeniorSupDays: 0,
          attendedJuniorSupDays: 0,
          paperCount: 0,
          owpCount: 0,
          twCount: 0,
          bankAccNo: "",
          bankName: "",
          ifscCode: "",
        } as any);
      } else if (pInfo.Status === "ERROR") {
        setClaimLoadError(
          pInfo.Message || "The claim service could not be reached. Please try again later."
        );
      }
      setLoading(false);
    }

    loadClaimData();

    return () => {
      isMounted = false;
    };
  }, [token]);

  // Handle Send OTP
  const handleSendOtp = async () => {
    if (otpSending || otpCooldown > 0) return;
    setOtpSending(true);
    setOtpError(null);
    setOtpSuccess(null);
    try {
      const res = await BillingService.sendClaimOtp(token);
      if (!res.Success) {
        setOtpError(res.Message || "Failed to send verification code. Please try again.");
        return;
      }
      setOtpSent(true);
      setOtpCooldown(60);
      setOtpSuccess(res.Message || "A 6-digit verification code has been emailed to your address.");
    } catch (err: any) {
      setOtpError(err?.message || "Failed to send verification code. Please try again.");
    } finally {
      setOtpSending(false);
    }
  };

  // Handle Verify OTP
  const handleVerifyOtp = async (codeToVerify?: string) => {
    if (otpVerificationInFlight.current) return;
    const code = (codeToVerify || otpCode).trim();
    if (code.length !== 6) {
      setOtpError("Please enter the complete 6-digit verification code.");
      return;
    }
    otpVerificationInFlight.current = true;
    setOtpVerifying(true);
    setOtpError(null);
    try {
      const res = await BillingService.verifyClaimOtp(token, code);
      if (res.Verified) {
        setIsVerified(true);
        if (res.Claim) {
          const raw = res.Claim;
          const localMatch = !raw.assignedRolesJson
            ? BillingService.getStaffClaims().find(
                (lc) =>
                  (lc.token && lc.token === raw.token) ||
                  (lc.id && lc.id === raw.id) ||
                  (lc.staffId && lc.staffId === raw.staffId)
              )
            : undefined;
          const c = localMatch
            ? {
                ...raw,
                assignedRolesJson: raw.assignedRolesJson || localMatch.assignedRolesJson,
                curriculumType: raw.curriculumType || localMatch.curriculumType,
                programLevel: raw.programLevel || localMatch.programLevel,
                examHours: raw.examHours || localMatch.examHours,
                creditTier: raw.creditTier || localMatch.creditTier,
              }
            : raw;
          setClaim(c);
          setAttendedSeniorSupDays(c.attendedSeniorSupDays || c.assignedSeniorSupDays || 0);
          setAttendedJuniorSupDays(c.attendedJuniorSupDays || c.assignedJuniorSupDays || 0);
          setTravelDays(c.travelDays || 0);
          setCapDays(c.capDays || 0);
          setPaperCount(c.paperCount || 0);
          setPaperSubject(c.paperSubject || "");
          if (c.paperItems && c.paperItems.length > 0) {
            setPaperItems(c.paperItems);
          }
          setOwpCount(c.owpCount || 0);
          setOwpSubject(c.owpSubject || "");
          setTwCount(c.twCount || 0);
          setOtherAmount(c.otherAmount || 0);
          setOtherDescription(c.otherDescription || "");
          setAdditionalDuties(parseAdditionalDuties(c.additionalDutiesJson));
          setRoleSlots(parseAdditionalDutySlots(c.additionalDutiesJson));
          setBankAccNo(c.bankAccNo || "");
          setBankName(c.bankName || "");
          setIfscCode(c.ifscCode || "");
          setRemarks(c.remarks || "");
        }
        Swal.fire({
          icon: "success",
          title: "Identity Verified!",
          text: "Welcome to your Examination Remuneration claim form.",
          timer: 1600,
          showConfirmButton: false,
        });
      } else {
        setOtpError(res.Message || "Invalid verification code.");
      }
    } catch (err: any) {
      setOtpError(err?.message || "Invalid or expired code. Please request a new one.");
    } finally {
      otpVerificationInFlight.current = false;
      setOtpVerifying(false);
    }
  };

  // Active Price Set (loaded by claim.priceSetId or rates or active default set)
  const activePriceSet = useMemo(() => {
    const sets = BillingService.getPriceSets();
    if (claim?.priceSetId) {
      const idLower = String(claim.priceSetId).trim().toLowerCase();
      const match = sets.find(
        (s) =>
          s.id?.toLowerCase() === idLower ||
          (idLower === "pset_standard_ug" && s.name.toLowerCase().includes("standard")) ||
          (idLower === "pset_pg_master" && s.name.toLowerCase().includes("pg")) ||
          (idLower === "pset_external_visiting" && s.name.toLowerCase().includes("external"))
      );
      if (match) return match;
    }
    const sr = claim?.seniorSupRate || 0;
    const jr = claim?.juniorSupRate || 0;
    if (sr > 0 || jr > 0) {
      const match = sets.find(
        (s) => (sr === 0 || s.seniorSupRate === sr) && (jr === 0 || s.juniorSupRate === jr)
      );
      if (match) return match;
    }
    return BillingService.getDefaultPriceSet();
  }, [claim?.priceSetId, claim?.seniorSupRate, claim?.juniorSupRate]);

  // Active section rates based on active price set
  const activeRates = useMemo(() => {
    return activePriceSet || BillingService.getBillingRates();
  }, [activePriceSet]);

  const isExternal = useMemo(() => {
    return claim?.roleType === "external" || (claim as any)?.isExternal === true;
  }, [claim]);

  const isModerator = useMemo(() => {
    return claim?.roleType === "moderator" || isExternal;
  }, [claim, isExternal]);

  const assignedRoles = useMemo<BillingRoleKey[]>(() => {
    if (claim?.assignedRolesJson !== undefined && claim?.assignedRolesJson !== null && claim.assignedRolesJson !== "") {
      return parseAssignedRoles(claim.assignedRolesJson);
    }
    const desig = (claim?.designation || "").toLowerCase();
    if (desig.includes("clerk") || desig.includes("accountant")) return ["clerk_accountant"];
    if (desig.includes("lab") && desig.includes("assist")) return ["lab_assistant"];
    if (desig.includes("expert")) return ["expert_assistant"];
    if (desig.includes("attendant")) return ["lab_attendant"];
    if (desig.includes("peon") || desig.includes("water")) return ["peon_waterman"];
    if (desig.includes("bell") || desig.includes("watchman") || desig.includes("sweep") || desig.includes("hamal")) {
      return ["bell_boy_allied"];
    }
    return [];
  }, [claim?.assignedRolesJson, claim?.designation]);

  const activeRules = useMemo(() => {
    return parsePdfRules(activePriceSet?.rulesJson);
  }, [activePriceSet?.rulesJson]);

  const allRoleDefs = useMemo(() => getAllRoleDefinitions(activeRules), [activeRules]);

  const isNonTeachingStaff = useMemo(() => {
    if ((claim as any)?.isTeaching === false) return true;
    if ((claim as any)?.isTeaching === true) return false;
    const supportKeys = new Set([
      "expert_assistant",
      "lab_assistant",
      "lab_attendant",
      "lab_peon",
      "clerk_accountant",
      "peon_waterman",
      "bell_boy_allied",
    ]);
    const hasSupportRole = assignedRoles.some((rk) => supportKeys.has(rk));
    const hasTeachingRole = assignedRoles.some((rk) => !supportKeys.has(rk));
    if (hasSupportRole && !hasTeachingRole) return true;
    const d = (claim?.designation || "").toLowerCase();
    return (
      d.includes("clerk") ||
      d.includes("accountant") ||
      d.includes("lab") ||
      d.includes("expert") ||
      d.includes("attendant") ||
      d.includes("peon") ||
      d.includes("water") ||
      d.includes("bell") ||
      d.includes("watchman") ||
      d.includes("sweep") ||
      d.includes("hamal") ||
      d.includes("non-teaching") ||
      d.includes("non teaching") ||
      d.includes("support") ||
      d.includes("helper") ||
      d.includes("office") ||
      d.includes("technician") ||
      d.includes("driver") ||
      d.includes("guard") ||
      d.includes("typist") ||
      d.includes("store") ||
      d.includes("librarian") ||
      (d.includes("assistant") && !d.includes("professor") && !d.includes("teaching"))
    );
  }, [claim, assignedRoles]);

  const selectableRoleDefs = useMemo(() => {
    return allRoleDefs.filter((d) =>
      isNonTeachingStaff ? d.group === "support" : d.group === "supervision" || d.group === "evaluation"
    );
  }, [allRoleDefs, isNonTeachingStaff]);

  const additionalRoleDefs = useMemo(() => {
    const extraKeys: string[] = [
      "chief_conductor",
      "joint_chief_conductor",
      "understudy_supervisor",
      "paper_setter",
      "internal_examiner",
      "external_examiner",
      "moderator",
      "revaluation",
      "expert_assistant",
      "lab_assistant",
      "lab_attendant",
      "lab_peon",
      "clerk_accountant",
      "peon_waterman",
      "bell_boy_allied",
    ];
    return allRoleDefs.filter(
      (d) =>
        (extraKeys.includes(d.key) || d.isCustom) &&
        assignedRoles.includes(d.key as BillingRoleKey) &&
        (!isNonTeachingStaff || d.group === "support")
    );
  }, [allRoleDefs, assignedRoles, isNonTeachingStaff]);

  const curriculumOptions = useMemo(() => getCurriculumOptions(activeRules), [activeRules]);
  const levelOptions = useMemo(() => getProgramLevelOptions(activeRules), [activeRules]);
  const hourOptions = useMemo(() => getExamHourOptions(activeRules), [activeRules]);

  const hasSrSup = useMemo(() => !isNonTeachingStaff && assignedRoles.includes("senior_supervisor"), [assignedRoles, isNonTeachingStaff]);
  const hasJrSup = useMemo(() => !isNonTeachingStaff && assignedRoles.includes("junior_supervisor"), [assignedRoles, isNonTeachingStaff]);

  const showSupervisionSection = !isNonTeachingStaff && (hasSrSup || hasJrSup);

  const showEvaluationSection = useMemo(() => {
    if (isNonTeachingStaff) return false;
    return (
      assignedRoles.includes("internal_examiner") ||
      assignedRoles.includes("external_examiner") ||
      assignedRoles.includes("moderator")
    );
  }, [assignedRoles, isNonTeachingStaff]);

  const srSupTotalAmount = useMemo(() => {
    return srSupSlots.reduce((sum, slot) => {
      const r =
        resolveRoleRateFromRules(activeRules, "senior_supervisor", {
          curriculumType: slot.curriculum || (claim?.curriculumType as CurriculumType) || "Non-NEP",
          programLevel: slot.level || (claim?.programLevel as ProgramLevel) || "UG",
          examHours: slot.hours,
          creditTier: (claim?.creditTier as CreditTier) || "over2",
          isExternal,
        }) ||
        claim?.seniorSupRate ||
        activeRates.seniorSupRate;
      return sum + (Number(slot.count) || 0) * r;
    }, 0);
  }, [srSupSlots, activeRules, claim, isExternal, activeRates.seniorSupRate]);

  const jrSupTotalAmount = useMemo(() => {
    return jrSupSlots.reduce((sum, slot) => {
      const r =
        resolveRoleRateFromRules(activeRules, "junior_supervisor", {
          curriculumType: slot.curriculum || (claim?.curriculumType as CurriculumType) || "Non-NEP",
          programLevel: slot.level || (claim?.programLevel as ProgramLevel) || "UG",
          examHours: slot.hours,
          creditTier: (claim?.creditTier as CreditTier) || "over2",
          isExternal,
        }) ||
        claim?.juniorSupRate ||
        activeRates.juniorSupRate;
      return sum + (Number(slot.count) || 0) * r;
    }, 0);
  }, [jrSupSlots, activeRules, claim, isExternal, activeRates.juniorSupRate]);

  const getDutySlots = (key: string): DutySlotItem[] => {
    const existing = roleSlots[key];
    if (existing && existing.length > 0) return existing;
    return [
      {
        curriculum: (claim?.curriculumType as CurriculumType) || "Non-NEP",
        level: roleLevels[key] || (claim?.programLevel as ProgramLevel) || "UG",
        hours: roleHours[key] || (claim?.examHours as ExamHours) || "3h",
        count: Number(additionalDuties[key]) || 0,
      },
    ];
  };

  const additionalDutiesTotal = useMemo(() => {
    return additionalRoleDefs.reduce((sum, def) => {
      const slots = getDutySlots(def.key);
      const roleSum = slots.reduce((s, slot) => {
        const cnt = Number(slot.count) || 0;
        if (cnt <= 0) return s;
        const rate = resolveRoleRateFromRules(activeRules, def.key, {
          curriculumType: slot.curriculum || claim?.curriculumType || "Non-NEP",
          programLevel: slot.level || (claim?.programLevel as ProgramLevel) || "UG",
          examHours: slot.hours || (claim?.examHours as ExamHours) || "3h",
          creditTier: claim?.creditTier || "over2",
          isExternal,
        });
        return s + cnt * rate;
      }, 0);
      return sum + roleSum;
    }, 0);
  }, [additionalRoleDefs, additionalDuties, roleSlots, roleHours, roleLevels, activeRules, claim, isExternal]);

  const handleStaffClassificationChange = (
    patch: Partial<{ curriculumType: CurriculumType; programLevel: ProgramLevel; examHours: ExamHours; creditTier: CreditTier }>
  ) => {
    if (!claim) return;
    const base = activePriceSet || BillingService.getBillingRates();
    const nextCtx = {
      curriculumType: patch.curriculumType ?? ((claim.curriculumType as CurriculumType) || "Non-NEP"),
      programLevel: patch.programLevel ?? ((claim.programLevel as ProgramLevel) || "UG"),
      examHours: patch.examHours ?? ((claim.examHours as ExamHours) || "3h"),
      creditTier: patch.creditTier ?? ((claim.creditTier as CreditTier) || "over2"),
      isExternal,
    };
    const subjEval = resolveSubjectEvalRates(activeRules, nextCtx.curriculumType, base, nextCtx.examHours, nextCtx.programLevel);
    const pla = resolvePharmacyLabAllowanceRates(activeRules, nextCtx.curriculumType, nextCtx.examHours, nextCtx.programLevel);
    const explicitTheoryBook = !isModerator
      ? activeRules.subjectEvalByCurriculumLevelHours?.[nextCtx.curriculumType]?.[nextCtx.programLevel]?.[nextCtx.examHours]?.theoryBooks ??
        activeRules.subjectEvalByCurriculumHours?.[nextCtx.curriculumType]?.[nextCtx.examHours]?.theoryBooks
      : undefined;
    const nextPaperRate =
      explicitTheoryBook !== undefined
        ? explicitTheoryBook
        : resolveTheoryRateFromRules(activeRules, { ...nextCtx, isModerator }) || base.theoryAssessmentRate;
    const nextSrRate = resolveRoleRateFromRules(activeRules, "senior_supervisor", nextCtx) || base.seniorSupRate;
    const nextJrRate = resolveRoleRateFromRules(activeRules, "junior_supervisor", nextCtx) || base.juniorSupRate;

    setClaim((prev) =>
      prev
        ? {
            ...prev,
            ...patch,
            seniorSupRate: nextSrRate,
            juniorSupRate: nextJrRate,
            paperRate: nextPaperRate,
            twRate: subjEval.twRate,
            practicalRate: subjEval.practicalRate,
            oralRate: subjEval.oralRate,
            owpRate: subjEval.practicalRate,
            projectOralRate: subjEval.projectOralRate,
            meRate: subjEval.meRate,
            ttRate: subjEval.ttRate,
            travelRate: pla.allowances.localTravel || base.travelAllowanceRate,
            capRate: activeRules.nonNep.capAllowance || base.capAllowanceRate,
          }
        : prev
    );

    setPaperItems((prev) =>
      prev.map((it) => {
        const thC = Number(it.theoryCount ?? it.count) || 0;
        const twC = Number(it.twCount) || 0;
        const prC = Number(it.practicalCount ?? it.owpCount) || 0;
        const orC = Number(it.oralCount) || 0;
        const poC = Number(it.projectOralCount) || 0;
        const meC = Number(it.meCount) || 0;
        const ttC = Number(it.ttCount) || 0;
        return {
          ...it,
          rate: nextPaperRate,
          theoryRate: nextPaperRate,
          twRate: subjEval.twRate,
          practicalRate: subjEval.practicalRate,
          oralRate: subjEval.oralRate,
          projectOralRate: subjEval.projectOralRate,
          meRate: subjEval.meRate,
          ttRate: subjEval.ttRate,
          total:
            thC * nextPaperRate +
            twC * subjEval.twRate +
            prC * subjEval.practicalRate +
            orC * subjEval.oralRate +
            poC * subjEval.projectOralRate +
            meC * subjEval.meRate +
            ttC * subjEval.ttRate,
        };
      })
    );
  };

  const handleToggleStaffRole = (roleKey: string) => {
    if (!claim) return;
    const current = parseAssignedRoles(claim.assignedRolesJson);
    const baseRoles = current.length > 0 ? current : assignedRoles;
    const exists = baseRoles.includes(roleKey as BillingRoleKey);
    const next = exists
      ? baseRoles.filter((k) => k !== roleKey)
      : [...baseRoles, roleKey as BillingRoleKey];
    setClaim((prev) =>
      prev ? { ...prev, assignedRolesJson: JSON.stringify(next) } : prev
    );
  };

  // Admin toggle: whether pricing & multiple calculations are visible to faculty.
  // Active Price Set dictates visibility directly so any toggle change by admin is instant!
  const showPricing = useMemo(() => {
    if (activePriceSet && typeof activePriceSet.showPricingToStaff === "boolean") {
      return activePriceSet.showPricingToStaff;
    }
    return claim?.showPricingToStaff !== false;
  }, [activePriceSet, claim?.showPricingToStaff]);

  // Dynamic Multiple Subjects Handlers
  const resolveSubjectRowRates = (
    lvl: ProgramLevel,
    hrs: ExamHours,
    forModerator: boolean,
    curr?: CurriculumType
  ) => {
    const base = activePriceSet || BillingService.getBillingRates();
    const ctx = {
      curriculumType: curr || (claim?.curriculumType as CurriculumType) || "Non-NEP",
      programLevel: lvl,
      examHours: hrs,
      creditTier: (claim?.creditTier as CreditTier) || "over2",
      isExternal,
    };
    const subjEval = resolveSubjectEvalRates(activeRules, ctx.curriculumType, base, hrs, lvl);
    const explicitTheoryBook = !forModerator
      ? activeRules.subjectEvalByCurriculumLevelHours?.[ctx.curriculumType]?.[lvl]?.[hrs]?.theoryBooks ??
        activeRules.subjectEvalByCurriculumHours?.[ctx.curriculumType]?.[hrs]?.theoryBooks
      : undefined;
    const theoryRate =
      explicitTheoryBook !== undefined
        ? explicitTheoryBook
        : resolveTheoryRateFromRules(activeRules, { ...ctx, isModerator: forModerator }) ||
          (forModerator ? base.moderationRate : base.theoryAssessmentRate);
    return {
      rate: theoryRate,
      theoryRate,
      twRate: subjEval.twRate,
      practicalRate: subjEval.practicalRate,
      oralRate: subjEval.oralRate,
      owpRate: subjEval.practicalRate,
      projectOralRate: subjEval.projectOralRate,
      meRate: subjEval.meRate,
      ttRate: subjEval.ttRate,
    };
  };

  const handleAddPaperItem = () => {
    const isMod = isModerator;
    const lvl = (claim?.programLevel as ProgramLevel) || "UG";
    const hrs = (claim?.examHours as ExamHours) || "3h";
    const rowRates = resolveSubjectRowRates(lvl, hrs, isMod);
    setPaperItems((prev) => [
      ...prev,
      {
        id: "sub-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
        subject: "",
        semester: "Sem-3",
        programLevel: lvl,
        examHours: hrs,
        rate: rowRates.rate,
        count: 0,
        theoryCount: 0,
        theoryRate: rowRates.theoryRate,
        twCount: 0,
        twRate: activeRates.twRate || 6,
        practicalCount: 0,
        practicalRate: activeRates.practicalRate || activeRates.owpRate || 10,
        oralCount: 0,
        oralRate: activeRates.oralRate || activeRates.owpRate || 10,
        owpCount: 0,
        owpRate: activeRates.owpRate || 10,
        ttCount: 0,
        ttRate: activeRates.ttRate || 4,
        total: 0,
      },
    ]);
  };

  const handleRemovePaperItem = (index: number) => {
    setPaperItems((prev) => {
      const isMod = isModerator;
      const defaultRate = isMod
        ? (claim?.paperRate || activeRates.moderationRate || 20)
        : (claim?.paperRate || activeRates.theoryAssessmentRate || 16);
      if (prev.length <= 1) {
        return [
          {
            id: "sub-1",
            subject: "",
            semester: "Sem-3",
            rate: defaultRate,
            count: 0,
            theoryCount: 0,
            theoryRate: defaultRate,
            twCount: 0,
            twRate: activeRates.twRate || 6,
            practicalCount: 0,
            practicalRate: activeRates.practicalRate || activeRates.owpRate || 10,
            oralCount: 0,
            oralRate: activeRates.oralRate || activeRates.owpRate || 10,
            owpCount: 0,
            owpRate: activeRates.owpRate || 10,
            ttCount: 0,
            ttRate: activeRates.ttRate || 4,
            total: 0,
          },
        ];
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleUpdatePaperItem = (index: number, patch: Partial<BillItem>) => {
    setPaperItems((prev) => {
      const next = [...prev];
      const cur = next[index];
      const updated = { ...cur, ...patch };

      if (isModerator) {
        const defaultRate = claim?.paperRate || activeRates.moderationRate || 20;
        const rate = updated.rate !== undefined && updated.rate > 0 ? updated.rate : defaultRate;
        const count = Number(updated.count) || 0;
        updated.rate = rate;
        updated.count = count;
        updated.theoryCount = count;
        updated.total = count * rate;
      } else {
        const thRate = updated.theoryRate || updated.rate || activeRates.theoryAssessmentRate || 16;
        const twRate = updated.twRate || activeRates.twRate || 6;
        const prRate = updated.practicalRate || activeRates.practicalRate || updated.owpRate || activeRates.owpRate || 10;
        const orRate = updated.oralRate || activeRates.oralRate || activeRates.owpRate || 10;
        const ttRate = updated.ttRate || activeRates.ttRate || 4;

        const thCount = updated.theoryCount !== undefined ? Number(updated.theoryCount) : Number(updated.count) || 0;
        const twCount = Number(updated.twCount) || 0;
        const prCount = updated.practicalCount !== undefined ? Number(updated.practicalCount) : (updated.owpCount ? Number(updated.owpCount) : 0);
        const orCount = Number(updated.oralCount) || 0;
        const ttCount = Number(updated.ttCount) || 0;

        updated.count = thCount;
        updated.theoryCount = thCount;
        updated.theoryRate = thRate;
        const projOrCount = updated.projectOralCount !== undefined ? updated.projectOralCount : (cur.projectOralCount || 0);
        const projOrRate = updated.projectOralRate || cur.projectOralRate || activeRates.projectOralRate || 25;
        const meCount = updated.meCount !== undefined ? updated.meCount : (cur.meCount || 0);
        const meRate = updated.meRate || cur.meRate || activeRates.meRate || 100;

        updated.twCount = twCount;
        updated.twRate = twRate;
        updated.practicalCount = prCount;
        updated.practicalRate = prRate;
        updated.oralCount = orCount;
        updated.oralRate = orRate;
        updated.projectOralCount = projOrCount;
        updated.projectOralRate = projOrRate;
        updated.meCount = meCount;
        updated.meRate = meRate;
        updated.owpCount = prCount;
        updated.owpRate = prRate;
        updated.ttCount = ttCount;
        updated.ttRate = ttRate;

        updated.total =
          thCount * thRate +
          twCount * twRate +
          prCount * prRate +
          orCount * orRate +
          projOrCount * projOrRate +
          meCount * meRate +
          ttCount * ttRate;
      }

      next[index] = updated;
      return next;
    });
  };

  const totalPaperCount = useMemo(() => {
    return paperItems.reduce((sum, it) => sum + (Number(it.theoryCount ?? it.count) || 0), 0);
  }, [paperItems]);

  const totalTwCount = useMemo(() => {
    return paperItems.reduce((sum, it) => sum + (Number(it.twCount) || 0), 0);
  }, [paperItems]);

  const totalPracticalCount = useMemo(() => {
    return paperItems.reduce((sum, it) => sum + (it.practicalCount !== undefined ? Number(it.practicalCount) : (it.owpCount ? Number(it.owpCount) : 0)), 0);
  }, [paperItems]);

  const totalOralCount = useMemo(() => {
    return paperItems.reduce((sum, it) => sum + (Number(it.oralCount) || 0), 0);
  }, [paperItems]);

  const totalProjectOralCount = useMemo(() => {
    return paperItems.reduce((sum, it) => sum + (Number(it.projectOralCount) || 0), 0);
  }, [paperItems]);

  const totalMeCount = useMemo(() => {
    return paperItems.reduce((sum, it) => sum + (Number(it.meCount) || 0), 0);
  }, [paperItems]);

  const totalTtCount = useMemo(() => {
    return paperItems.reduce((sum, it) => sum + (Number(it.ttCount) || 0), 0);
  }, [paperItems]);

  const totalSubjectsAmount = useMemo(() => {
    return paperItems.reduce((sum, it) => sum + (Number(it.total) || 0), 0);
  }, [paperItems]);

  // Live total calculation
  const calculatedTotal = useMemo(() => {
    if (!claim) return 0;
    const rates = activeRates;

    if (isModerator) {
      const papers = totalSubjectsAmount;
      const trav = isExternal
        ? (Number(travelDays) || 0) *
        (rates.travelAllowanceRate || claim.travelRate || 200)
        : 0;
      const cap =
        (Number(capDays) || 0) *
        (rates.capAllowanceRate || claim.capRate || 175);
      const other = Number(otherAmount) || 0;
      return Math.round(papers + trav + cap + additionalDutiesTotal + other);
    }

    const sr = srSupTotalAmount;
    const jr = jrSupTotalAmount;
    const subjectsTotal = totalSubjectsAmount;
    const other = Number(otherAmount) || 0;
    return Math.round(sr + jr + subjectsTotal + additionalDutiesTotal + other);
  }, [
    claim,
    activeRates,
    isModerator,
    isExternal,
    srSupTotalAmount,
    jrSupTotalAmount,
    travelDays,
    capDays,
    totalSubjectsAmount,
    additionalDutiesTotal,
    otherAmount,
  ]);

  const words = useMemo(() => numberToWords(calculatedTotal), [calculatedTotal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!bankAccNo.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Bank Account Required",
        text: "Please provide your bank account number for remuneration credit.",
      });
      return;
    }

    if (showEvaluationSection) {
      for (let i = 0; i < paperItems.length; i++) {
        const it = paperItems[i];
        const hasDuties =
          (Number(it.theoryCount ?? it.count) || 0) > 0 ||
          (Number(it.twCount) || 0) > 0 ||
          (Number(it.practicalCount ?? it.owpCount) || 0) > 0 ||
          (Number(it.oralCount) || 0) > 0 ||
          (Number(it.projectOralCount) || 0) > 0 ||
          (Number(it.meCount) || 0) > 0 ||
          (Number(it.ttCount) || 0) > 0 ||
          (Number(it.count) || 0) > 0;

        if ((hasDuties || paperItems.length > 1) && !it.subject.trim()) {
          Swal.fire({
            icon: "warning",
            title: "Subject Name Mandatory",
            text: `Please enter the Subject Name for Subject #${i + 1} (${it.semester || "Sem-3"}) before submitting.`,
            confirmButtonColor: "#4f46e5",
          });
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const validPaperItems = paperItems.filter(
        (it) =>
          it.subject.trim() ||
          it.count > 0 ||
          (it.theoryCount || 0) > 0 ||
          (it.twCount || 0) > 0 ||
          (it.practicalCount || 0) > 0 ||
          (it.oralCount || 0) > 0 ||
          (it.projectOralCount || 0) > 0 ||
          (it.meCount || 0) > 0 ||
          (it.owpCount || 0) > 0 ||
          (it.ttCount || 0) > 0
      );
      const sumTheory = validPaperItems.reduce((acc, it) => acc + (Number(it.theoryCount ?? it.count) || 0), 0);
      const sumTw = validPaperItems.reduce((acc, it) => acc + (Number(it.twCount) || 0), 0);
      const sumPractical = validPaperItems.reduce((acc, it) => acc + (it.practicalCount !== undefined ? Number(it.practicalCount) : (it.owpCount ? Number(it.owpCount) : 0)), 0);
      const sumOral = validPaperItems.reduce((acc, it) => acc + (Number(it.oralCount) || 0), 0);
      const sumProjOral = validPaperItems.reduce((acc, it) => acc + (Number(it.projectOralCount) || 0), 0);
      const sumMe = validPaperItems.reduce((acc, it) => acc + (Number(it.meCount) || 0), 0);
      const sumTt = validPaperItems.reduce((acc, it) => acc + (Number(it.ttCount) || 0), 0);
      const subjectList = validPaperItems.map((it) => it.subject.trim()).filter(Boolean).join(", ");
      const primarySem = validPaperItems[0]?.semester || "Sem-3";

      const updated = await BillingService.submitClaimToApi(token, {
        priceSetId: activePriceSet.id || claim?.priceSetId,
        priceSetName: activePriceSet.name || claim?.priceSetName,
        seniorSupRate: claim?.seniorSupRate || activePriceSet.seniorSupRate,
        juniorSupRate: claim?.juniorSupRate || activePriceSet.juniorSupRate,
        travelRate: isExternal ? (claim?.travelRate || activePriceSet.travelAllowanceRate) : 0,
        capRate: isModerator ? (claim?.capRate || activePriceSet.capAllowanceRate) : 0,
        showPricingToStaff: activePriceSet.showPricingToStaff,
        attendedSeniorSupDays: isModerator ? 0 : Number(attendedSeniorSupDays) || 0,
        attendedJuniorSupDays: isModerator ? 0 : Number(attendedJuniorSupDays) || 0,
        travelDays: isExternal ? Number(travelDays) || 0 : 0,
        capDays: isModerator ? Number(capDays) || 0 : 0,
        paperItems: validPaperItems.length > 0 ? validPaperItems : paperItems,
        paperCount: sumTheory,
        paperSubject: subjectList,
        paperSemester: primarySem,
        twCount: isModerator ? 0 : sumTw,
        practicalCount: isModerator ? 0 : sumPractical,
        oralCount: isModerator ? 0 : sumOral,
        projectOralCount: isModerator ? 0 : sumProjOral,
        meCount: isModerator ? 0 : sumMe,
        owpCount: isModerator ? 0 : sumPractical,
        owpSubject: isModerator ? "" : subjectList,
        ttCount: isModerator ? 0 : sumTt,
        otherAmount: Number(otherAmount) || 0,
        otherDescription: otherDescription.trim(),
        curriculumType: claim?.curriculumType || "Non-NEP",
        programLevel: claim?.programLevel || "UG",
        examHours: claim?.examHours || "3h",
        creditTier: claim?.creditTier || "over2",
        assignedRolesJson: claim?.assignedRolesJson,
        additionalDutiesJson: JSON.stringify({ ...additionalDuties, __slots: roleSlots }),
        bankAccNo: bankAccNo.trim(),
        bankName: bankName.trim(),
        ifscCode: ifscCode.trim(),
        remarks: remarks.trim(),
        grandTotal: calculatedTotal,
        amountInWords: numberToWords(calculatedTotal),
      });

      setClaim(updated);

      Swal.fire({
        icon: "success",
        title: "Thank you for your response!",
        html: `
          <div style="font-size: 13.5px; text-align: left; line-height: 1.6;">
            <p>Your examination remuneration claim has been successfully submitted to the Exam Office.</p>
            <p style="margin-top: 8px; color: #475569;">
              The claim is now locked for Admin verification. Once approved, you will receive an official email confirmation with an OTP link to preview and download your bill.
            </p>
          </div>
        `,
        confirmButtonText: "Done",
        confirmButtonColor: "#16a34a",
      });
    } catch (err: any) {
      Swal.fire({
        icon: "error",
        title: "Submission Error",
        text: err?.message || "Could not submit claim. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-950">
        <div className="text-center">
          <div className="mx-auto size-10 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
          <p className="mt-3 text-sm font-medium text-gray-600 dark:text-gray-400">
            Loading claim link...
          </p>
        </div>
      </div>
    );
  }

  if (!token || !claim) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-950">
        <div className="max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-xl dark:border-gray-800 dark:bg-gray-900">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
            <AlertCircle className="size-8" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-gray-900 dark:text-white">
            {claimLoadError ? "Claim Service Unavailable" : "Claim Link Not Recognized"}
          </h1>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {claimLoadError
              ? `The claim could not be loaded because the server request failed (${claimLoadError}). Please try again later or contact the Exam Office.`
              : "This remuneration claim link could not be found or has expired. Please verify the link from your college email or contact the Exam Office."}
          </p>
        </div>
      </div>
    );
  }

  if (claim.status === "STOPPED") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-950">
        <div className="max-w-md rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-xl dark:border-amber-900/50 dark:bg-gray-900">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <Ban className="size-8" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-gray-900 dark:text-white">
            Claim Link Deactivated
          </h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            {claimLoadError || "This remuneration claim link has been stopped or deactivated by the Exam Office."}
          </p>
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
            If you need to submit or modify your remuneration details, please contact the Examination Section to receive a fresh claim link.
          </div>
        </div>
      </div>
    );
  }

  if (isLinkExpired || (claim && claim.status === "EXPIRED")) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4 dark:bg-gray-950">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xl dark:border-rose-950 dark:bg-gray-900">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
            <Clock className="size-8" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-gray-900 dark:text-white">
            Link Has Expired
          </h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            {expiredMessage || claimLoadError || "For security and privacy reasons, this examination remuneration link has expired."}
          </p>
          <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50/80 p-3 text-xs text-gray-600 dark:border-gray-800 dark:bg-gray-800/40 dark:text-gray-300">
            Please contact the College Examination Section to request a fresh secure link or to collect an official physical copy of your approved bill.
          </div>
        </div>
      </div>
    );
  }

  const isSubmittedState = String(claim.status || "").trim().toUpperCase() === "SUBMITTED";
  const isApprovedState = String(claim.status || "").trim().toUpperCase() === "APPROVED";

  // ==========================================
  // CASE 0: OTP VERIFICATION CHALLENGE
  // ==========================================
  // The emailed code comes first, also for a submitted or approved claim: the server shows no details before it.
  if (!isVerified) {
    const isApprovedClaim = isApprovedState;

    return (
      <>
        <PageMeta
          title={isApprovedClaim ? "Verify Identity | Access Approved Bill" : "Verify Identity | Examination Remuneration Claim"}
          description="Verify your registered email with 6-digit OTP to access your examination remuneration claim."
        />

        <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/30 to-blue-50/40 p-4 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-2xl dark:border-indigo-950 dark:bg-gray-900">
            {/* Top Security Banner */}
            <div className={`bg-gradient-to-r ${isApprovedClaim ? "from-emerald-600 to-teal-700" : "from-indigo-600 via-blue-600 to-indigo-700"} px-6 py-8 text-center text-white`}>
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs ring-4 ring-white/10 shadow-inner">
                <ShieldCheck className="size-8 text-white" />
              </div>
              <h2 className="mt-4 text-xl font-black tracking-tight sm:text-2xl">
                {isApprovedClaim ? "Approved Bill Verification" : "Identity Verification"}
              </h2>
              <p className="mt-1 text-xs text-indigo-100/90 font-medium">
                {isApprovedClaim
                  ? "Verify your registered email to preview and download your approved bill"
                  : "Examination Remuneration & Duty Billing Portal"}
              </p>
            </div>

            {/* Profile Bar */}
            <div className="border-b border-gray-100 bg-gray-50/80 px-6 py-3.5 dark:border-gray-800 dark:bg-gray-800/40">
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="text-[11px] text-gray-500 dark:text-gray-400">Claimant:</span>
                  <p className="font-bold text-gray-900 dark:text-white">{claim.staffName}</p>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-gray-500 dark:text-gray-400">Department:</span>
                  <p className="font-semibold text-gray-800 dark:text-gray-200">
                    {claim.department || "Administration"}
                  </p>
                </div>
              </div>
            </div>

            {/* Verification Content */}
            <div className="p-6 sm:p-8">
              {!otpSent ? (
                <div className="text-center">
                  <div className={`mx-auto flex size-12 items-center justify-center rounded-full ${isApprovedClaim ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400" : "bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400"}`}>
                    <Mail className="size-6" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-gray-900 dark:text-white">
                    One-Time Password Required
                  </h3>
                  <p className="mt-1.5 text-xs text-gray-600 dark:text-gray-400 leading-relaxed max-w-sm mx-auto">
                    {isApprovedClaim
                      ? "To protect sensitive financial and bank account details on your approved bill, a verification code will be sent to your registered email:"
                      : "To protect sensitive financial and bank account information, an OTP verification code will be sent to your registered email:"}
                  </p>

                  <div className="my-4 inline-block rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-2 font-mono text-xs font-bold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300">
                    {claim.email || "Registered College Email"}
                  </div>

                  {otpError && (
                    <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                      {otpError}
                    </div>
                  )}

                  <button
                    onClick={handleSendOtp}
                    disabled={otpSending}
                    className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition-all hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                  >
                    {otpSending ? (
                      <>
                        <RefreshCw className="size-4 animate-spin" />
                        <span>Sending Code...</span>
                      </>
                    ) : (
                      <>
                        <Mail className="size-4" />
                        <span>Send 6-Digit Verification Code</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div>
                  <div className="text-center">
                    <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                      <KeyRound className="size-6" />
                    </div>
                    <h3 className="mt-3 text-base font-bold text-gray-900 dark:text-white">
                      Enter Verification Code
                    </h3>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      A 6-digit OTP has been dispatched to:
                    </p>
                    <p className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    </p>
                  </div>

                  {otpSuccess && (
                    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-center text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                      {otpSuccess}
                    </div>
                  )}

                  {otpError && (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-2.5 text-center text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                      {otpError}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleVerifyOtp();
                    }}
                    className="mt-6 flex flex-col items-center"
                  >
                    <InputOTP
                      maxLength={6}
                      value={otpCode}
                      autoFocus
                      inputMode="numeric"
                      pattern="^[0-9]*$"
                      disabled={otpVerifying}
                      onChange={(v) => {
                        setOtpCode(v);
                        setOtpError(null);
                      }}
                    >
                      <InputOTPGroup className="gap-2 sm:gap-2.5">
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                          <InputOTPSlot
                            key={i}
                            index={i}
                            className="size-11 sm:size-12 rounded-xl border-2 text-lg font-black transition-all focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/30"
                          />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>

                    <button
                      type="submit"
                      disabled={otpVerifying || otpCode.length !== 6}
                      className="mt-6 w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition-all hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                    >
                      {otpVerifying ? (
                        <>
                          <RefreshCw className="size-4 animate-spin" />
                          <span>Verifying...</span>
                        </>
                      ) : (
                        <>
                          <span>Verify & Access Claim Form</span>
                          <ArrowRight className="size-4" />
                        </>
                      )}
                    </button>
                  </form>

                  <div className="mt-5 text-center">
                    <button
                      onClick={handleSendOtp}
                      disabled={otpSending || otpCooldown > 0}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline disabled:text-gray-400 disabled:no-underline cursor-pointer"
                    >
                      {otpCooldown > 0 ? `Resend code in ${otpCooldown}s` : "Didn't receive the code? Resend"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Notice */}
            <div className="border-t border-gray-100 bg-gray-50/80 px-6 py-3 text-center text-[11px] text-gray-500 dark:border-gray-800 dark:bg-gray-800/40">
              Exam Office Multi-Factor Security Protection &bull; Code valid for 10 minutes
            </div>
          </div>
        </div>
      </>
    );
  }

  // ==========================================
  // CASE 1: APPROVED OR SUBMITTED STATE (LINK CLOSED)
  // ==========================================
  if (isApprovedState || isSubmittedState) {

    return (
      <>
        <PageMeta
          title={isApprovedState ? "Response Approved | GradeSphere Exam Remuneration" : "Thank You | GradeSphere Exam Remuneration"}
          description={isApprovedState ? "Your exam billing response has been approved by the Admin." : "Thank you for submitting your exam billing response."}
        />

        <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 py-12 px-4 dark:from-gray-950 dark:to-gray-900">
          <div className="mx-auto max-w-2xl">
            {/* College Banner */}
            <div className="mb-6 text-center">
              {collegeBanner ? (
                <div className="flex justify-center mb-3">
                  <img
                    src={collegeBanner}
                    alt={claim.collegeName || "College Banner"}
                    className="max-h-20 max-w-full object-contain"
                  />
                </div>
              ) : claim.collegeName ? (
                <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  {claim.collegeName}
                </h2>
              ) : null}
              <h1 className="text-2xl font-bold text-gray-800 dark:text-white/90">
                Exam Remuneration Portal
              </h1>
            </div>

            {/* Approved / Submitted & Locked Card */}
            <div className={`overflow-hidden rounded-2xl border ${isApprovedState ? "border-emerald-200 dark:border-emerald-900/50" : "border-emerald-200 dark:border-emerald-900/50"} bg-white shadow-xl dark:bg-gray-900`}>
              {/* Header Badge */}
              <div className={`bg-gradient-to-r ${isApprovedState ? "from-emerald-600 to-teal-600" : "from-emerald-600 via-teal-600 to-emerald-700"} p-6 text-center text-white`}>
                <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-white/20">
                  <CheckCircle2 className="size-8 text-white" />
                </div>
                <h2 className="mt-3 text-2xl font-black tracking-tight">
                  {isApprovedState ? "Your response has been approved" : "Your form has been submitted"}
                </h2>
                <p className="mt-1 text-xs text-emerald-100">
                  {isApprovedState
                    ? "Your examination remuneration claim has been verified and sanctioned by the Admin. You can preview and download your official approved bill below."
                    : "Thank you for your response! Your examination remuneration claim has been received by the Exam Office and is locked under Admin review."}
                </p>
              </div>

              {/* Status Notice */}
              <div className="border-b border-gray-100 bg-emerald-50/50 p-4 text-xs text-emerald-900 dark:border-gray-800 dark:bg-emerald-950/20 dark:text-emerald-300">
                <div className="flex items-center gap-2 font-semibold">
                  <Lock className="size-4 text-emerald-600" />
                  <span>{isApprovedState ? "Email Link Closed • Approved" : "Form Submitted • Link Closed"}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                  {isApprovedState
                    ? "This claim is approved and locked. Your official approved statement and PDF bill are ready for preview and download below."
                    : "Thank you! Your response has been safely submitted and is now closed for further editing. Bill preview and download will become available once the Admin approves your response."}
                </p>
              </div>

              {/* Summary Details */}
              <div className="space-y-4 p-6 text-xs">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50">
                  <div>
                    <span className="text-[11px] text-gray-500">Faculty Name:</span>
                    <p className="font-bold text-gray-900 dark:text-white">{claim.staffName}</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500">Employee Code:</span>
                    <p className="font-bold text-gray-900 dark:text-white">
                      {claim.employeeCode || "-"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500">Department / Role:</span>
                    <p className="font-bold text-gray-900 dark:text-white">
                      {claim.department} ({claim.designation})
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500">Supervision Session:</span>
                    <p className="font-bold text-gray-900 dark:text-white">{claim.sessionName}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
                    <span className="text-[11px] text-gray-500">
                      {isApprovedState ? "Approved Bill No:" : "Claim Status:"}
                    </span>
                    <p className={`mt-1 font-mono text-sm font-bold ${isApprovedState ? "text-indigo-600 dark:text-indigo-400" : "text-amber-600 dark:text-amber-400"}`}>
                      {isApprovedState ? (claim.savedBillNo || "STF-APPROVED") : "Under Review • Sanction Pending"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-800 dark:bg-gray-900">
                    <span className="text-[11px] text-gray-500">
                      {showPricing
                        ? (isApprovedState ? "Sanctioned Remuneration:" : "Claimed Remuneration:")
                        : "Examination Workload:"}
                    </span>
                    <p
                      className={`mt-1 font-black ${showPricing
                        ? isApprovedState ? "text-lg text-emerald-600 dark:text-emerald-400" : "text-lg text-indigo-600 dark:text-indigo-400"
                        : "text-sm text-indigo-600 dark:text-indigo-400"
                        }`}
                    >
                      {showPricing
                        ? `₹ ${(isApprovedState && claim.grandTotal && claim.grandTotal > 0 ? claim.grandTotal : calculatedTotal).toLocaleString()}`
                        : `${claim.attendedSeniorSupDays || claim.assignedSeniorSupDays || 0} Sr / ${claim.attendedJuniorSupDays || claim.assignedJuniorSupDays || 0} Jr`}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-gray-800 dark:bg-gray-900">
                  <span className="font-semibold text-gray-700 dark:text-gray-300">
                    {showPricing ? "Remuneration Breakdown:" : "Sanctioned Examination Duties & Workload:"}
                  </span>
                  <div className="mt-2 text-xs">
                    {showPricing ? (
                      <div className="space-y-1 text-gray-600 dark:text-gray-400">
                        {claim.attendedSeniorSupDays > 0 && (
                          <div className="flex justify-between">
                            <span>
                              Senior Supervision ({claim.attendedSeniorSupDays} Days):
                            </span>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              ₹ {(srSupTotalAmount > 0 ? srSupTotalAmount : claim.attendedSeniorSupDays * (claim.seniorSupRate || activeRates.seniorSupRate)).toLocaleString()}
                            </span>
                          </div>
                        )}
                        {claim.attendedJuniorSupDays > 0 && (
                          <div className="flex justify-between">
                            <span>
                              Junior Supervision ({claim.attendedJuniorSupDays} Sessions):
                            </span>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              ₹ {(jrSupTotalAmount > 0 ? jrSupTotalAmount : claim.attendedJuniorSupDays * (claim.juniorSupRate || activeRates.juniorSupRate)).toLocaleString()}
                            </span>
                          </div>
                        )}
                        {claim.paperItems && claim.paperItems.length > 0 ? (
                          <div className="space-y-1.5 my-2">
                            {claim.paperItems
                              .filter((it) => it.subject || it.count > 0 || (it.twCount || 0) > 0 || (it.practicalCount || 0) > 0 || (it.oralCount || 0) > 0 || (it.projectOralCount || 0) > 0 || (it.meCount || 0) > 0 || (it.owpCount || 0) > 0)
                              .map((it, idx) => {
                                const th = it.theoryCount !== undefined ? it.theoryCount : (it.count || 0);
                                const tw = it.twCount || 0;
                                const pr = it.practicalCount !== undefined ? it.practicalCount : (it.owpCount || 0);
                                const or = it.oralCount || 0;
                                const projOr = it.projectOralCount || 0;
                                const me = it.meCount || 0;
                                const tt = it.ttCount || 0;
                                const rTotal = it.total || (th * (it.theoryRate || (isModerator ? activeRates.moderationRate : activeRates.theoryAssessmentRate)));

                                return (
                                  <div key={it.id || idx} className="rounded border border-gray-200 bg-gray-50/80 p-2 dark:border-gray-800 dark:bg-gray-800/40">
                                    <div className="flex justify-between font-semibold text-gray-800 dark:text-gray-200">
                                      <span>
                                        {isModerator ? "Moderation" : "Subject"}: <b>{it.subject || "Paper"}</b> ({it.semester} · {it.curriculumType || claim.curriculumType || "Non-NEP"} · {it.programLevel || claim.programLevel || "UG"} · {it.examHours || claim.examHours || "3h"})
                                      </span>
                                      <span className="text-indigo-700 dark:text-indigo-400">₹ {rTotal.toLocaleString()}</span>
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-gray-500">
                                      {th > 0 && <span>Theory: {th} {isModerator ? "papers" : "books"} </span>}
                                      {tw > 0 && <span>• TW: {tw} st </span>}
                                      {pr > 0 && <span>• Practical: {pr} st </span>}
                                      {or > 0 && <span>• Oral: {or} st </span>}
                                      {projOr > 0 && <span>• Project Oral: {projOr} st </span>}
                                      {me > 0 && <span>• Remun for M.E.: {me} st </span>}
                                      {tt > 0 && <span>• Test: {tt} st </span>}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        ) : (
                          <>
                            {claim.paperCount > 0 && (
                              <div className="flex justify-between">
                                <span>
                                  {isModerator ? "Moderated Papers" : "Theory Papers"} ({claim.paperCount} {isModerator ? "Papers" : "Books"} × ₹
                                  {claim.paperRate || (isModerator ? activeRates.moderationRate : activeRates.theoryAssessmentRate)}):
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-white">
                                  ₹ {claim.paperCount * (claim.paperRate || (isModerator ? activeRates.moderationRate : activeRates.theoryAssessmentRate))}
                                </span>
                              </div>
                            )}
                            {claim.owpCount > 0 && (
                              <div className="flex justify-between">
                                <span>
                                  Practical / Oral ({claim.owpCount} Students × ₹{claim.owpRate || activeRates.owpRate}):
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-white">
                                  ₹ {claim.owpCount * (claim.owpRate || activeRates.owpRate)}
                                </span>
                              </div>
                            )}
                            {claim.twCount > 0 && (
                              <div className="flex justify-between">
                                <span>Term Work ({claim.twCount} Students × ₹{claim.twRate || activeRates.twRate}):</span>
                                <span className="font-semibold text-gray-900 dark:text-white">
                                  ₹ {claim.twCount * (claim.twRate || activeRates.twRate)}
                                </span>
                              </div>
                            )}
                          </>
                        )}
                        {claim.travelDays && claim.travelDays > 0 && (claim.roleType === "external" || (claim as any).isExternal) ? (
                          <div className="flex justify-between">
                            <span>Travel Allowance ({claim.travelDays} Days × ₹{claim.travelRate || activeRates.travelAllowanceRate}):</span>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              ₹ {claim.travelDays * (claim.travelRate || activeRates.travelAllowanceRate)}
                            </span>
                          </div>
                        ) : null}
                        {claim.capDays && claim.capDays > 0 ? (
                          <div className="flex justify-between">
                            <span>CAP Allowance ({claim.capDays} Days × ₹{claim.capRate || activeRates.capAllowanceRate}):</span>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              ₹ {claim.capDays * (claim.capRate || activeRates.capAllowanceRate)}
                            </span>
                          </div>
                        ) : null}
                        {claim.otherAmount > 0 && (
                          <div className="flex justify-between">
                            <span>Other Allowances / Conveyance:</span>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              ₹ {claim.otherAmount}
                            </span>
                          </div>
                        )}
                        {additionalRoleDefs.flatMap((def) => {
                          const slots = getDutySlots(def.key).filter((s) => (Number(s.count) || 0) > 0);
                          return slots.map((slot, idx) => {
                            const slotCurr = slot.curriculum || claim.curriculumType || "Non-NEP";
                            const r = resolveRoleRateFromRules(activeRules, def.key, {
                              curriculumType: slotCurr,
                              programLevel: slot.level || claim.programLevel || "UG",
                              examHours: slot.hours || claim.examHours || "3h",
                              creditTier: claim.creditTier || "over2",
                              isExternal,
                            });
                            return (
                              <div key={`brk-${def.key}-${idx}`} className="flex justify-between">
                                <span>
                                  {def.label} ({slotCurr}, {slot.level}, {slot.hours} · {slot.count} {def.unit} × ₹{r}):
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-white">
                                  ₹ {(slot.count * r).toLocaleString()}
                                </span>
                              </div>
                            );
                          });
                        })}
                        <div className="border-t border-gray-200 pt-1.5 flex justify-between font-bold text-gray-900 dark:border-gray-700 dark:text-white">
                          <span>Grand Total:</span>
                          <span>₹ {(isApprovedState && claim.grandTotal && claim.grandTotal > 0 ? claim.grandTotal : calculatedTotal).toLocaleString()}</span>
                        </div>
                      </div>
                    ) : isModerator ? (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                          <span className="text-[11px] text-gray-500">Moderated Papers:</span>
                          <p className="font-bold text-gray-900 dark:text-white">
                            {claim.paperCount || 0} Papers
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                          <span className="text-[11px] text-gray-500">CAP Attendance:</span>
                          <p className="font-bold text-gray-900 dark:text-white">
                            {claim.capDays || 0} Day(s)
                          </p>
                        </div>
                        {isExternal && (
                          <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                            <span className="text-[11px] text-gray-500">Travel Days (TA):</span>
                            <p className="font-bold text-gray-900 dark:text-white">
                              {claim.travelDays || 0} Day(s)
                            </p>
                          </div>
                        )}
                        {claim.otherAmount > 0 && (
                          <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                            <span className="text-[11px] text-gray-500">Other Expenses:</span>
                            <p className="font-bold text-gray-900 dark:text-white">
                              ₹ {claim.otherAmount}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                          <span className="text-[11px] text-gray-500">Senior Supervision:</span>
                          <p className="font-bold text-gray-900 dark:text-white">
                            {claim.attendedSeniorSupDays || claim.assignedSeniorSupDays || 0} Day(s)
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                          <span className="text-[11px] text-gray-500">Junior Supervision:</span>
                          <p className="font-bold text-gray-900 dark:text-white">
                            {claim.attendedJuniorSupDays || claim.assignedJuniorSupDays || 0} Session(s)
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                          <span className="text-[11px] text-gray-500">Theory Papers:</span>
                          <p className="font-bold text-gray-900 dark:text-white">
                            {claim.paperCount || 0} Books
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                          <span className="text-[11px] text-gray-500">Term Work (TW):</span>
                          <p className="font-bold text-gray-900 dark:text-white">
                            {claim.twCount || 0} Students
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                          <span className="text-[11px] text-gray-500">Practical Exam:</span>
                          <p className="font-bold text-gray-900 dark:text-white">
                            {claim.practicalCount ?? claim.owpCount ?? 0} Students
                          </p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-2.5 dark:bg-gray-800">
                          <span className="text-[11px] text-gray-500">Oral Exam:</span>
                          <p className="font-bold text-gray-900 dark:text-white">
                            {claim.oralCount || 0} Students
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-3.5 dark:border-gray-800 dark:bg-gray-900">
                  <span className="font-semibold text-gray-700 dark:text-gray-300">
                    Bank Account for Credit:
                  </span>
                  <p className="mt-1 font-mono text-gray-800 dark:text-gray-200">
                    A/C: {claim.bankAccNo} • {claim.bankName} • IFSC: {claim.ifscCode}
                  </p>
                </div>

                {/* PDF Action Buttons - Only accessible after admin approval */}
                {isApprovedState ? (
                  <div className="pt-2 flex flex-col gap-3 sm:flex-row">
                    <button
                      onClick={() => setShowPdfModal(true)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white shadow-md transition hover:bg-emerald-700 cursor-pointer"
                    >
                      <Eye className="size-4" />
                      <span>Preview Bill PDF</span>
                    </button>

                    <button
                      onClick={() => setShowPdfModal(true)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 py-3 text-xs font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 cursor-pointer"
                    >
                      <Download className="size-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Download Official PDF</span>
                    </button>
                  </div>
                ) : (
                  <div className="pt-2">
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 text-xs text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                      <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-sm">Your form has been submitted</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-emerald-800/90 dark:text-emerald-300/90">
                        Your examination remuneration claim has been received by the Exam Office. The link is now closed and locked for audit. Once the Admin verifies and approves your claim, you will receive an official email confirmation with an OTP verification link to preview and download your sanctioned bill.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {showPdfModal && (
          <BillingClaimPdfModal
            claim={claim}
            collegeInfo={{
              name: claim.collegeName,
              bannerUrl: collegeBanner || undefined,
              bannerDataUrl: collegeBanner || undefined,
            }}
            onClose={() => setShowPdfModal(false)}
          />
        )}
      </>
    );
  }

  // ==========================================
  // CASE 2: ACTIVE FORM (FILL REMUNERATION CLAIM)
  // ==========================================
  return (
    <>
      <PageMeta
        title={`Exam Remuneration Claim | ${claim.sessionName}`}
        description="Submit your exam remuneration details."
      />

      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 py-10 px-3 sm:px-6 dark:from-gray-950 dark:to-gray-900">
        <div className="mx-auto max-w-6xl xl:max-w-7xl">
          {/* Header */}
          <div className="mb-6 text-center">
            {collegeBanner ? (
              <div className="flex justify-center mb-3">
                <img
                  src={collegeBanner}
                  alt={claim.collegeName || "College Banner"}
                  className="max-h-20 max-w-full object-contain"
                />
              </div>
            ) : claim.collegeName ? (
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                {claim.collegeName}
              </h2>
            ) : null}
            <h1 className="text-2xl font-bold text-gray-800 dark:text-white/90">
              {isModerator ? "Moderation Remuneration Bill Form" : "Examination Remuneration Bill Form"}
            </h1>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {isModerator
                ? `Branch / Exam: ${claim.sessionName || "Administration"}`
                : `Supervision Letter Session: ${claim.sessionName}`}
            </p>
          </div>

          {/* Form Card */}
          <form
            onSubmit={handleSubmit}
            className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl dark:border-gray-800 dark:bg-gray-900"
          >
            {/* Staff Profile Bar */}
            <div className="border-b border-gray-100 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/40">
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[11px] text-gray-500">Faculty Name:</span>
                  <p className="font-bold text-gray-900 dark:text-white">{claim.staffName}</p>
                </div>
                <div>
                  <span className="text-[11px] text-gray-500">
                    {isExternal ? "College Name:" : "Employee Code:"}
                  </span>
                  <p className="font-bold text-gray-900 dark:text-white">
                    {isExternal ? claim.department || claim.collegeName || "Visiting Faculty" : claim.employeeCode || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-gray-500">Department / Branch:</span>
                  <p className="font-bold text-gray-900 dark:text-white">{claim.department || "Administration"}</p>
                </div>
                <div>
                  <span className="text-[11px] text-gray-500">Role / Designation:</span>
                  <p className="font-bold text-gray-900 dark:text-white">
                    {isExternal
                      ? "External Visiting Moderator"
                      : claim.roleType === "moderator"
                        ? "Internal Moderator"
                        : claim.designation}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-6 p-6 text-xs text-gray-800 dark:text-gray-200">
              {/* CLASSIFICATION & ASSIGNED ROLES BANNER */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 dark:border-indigo-900/50 dark:bg-indigo-950/30">
                <span className="text-[11px] font-bold text-indigo-900 dark:text-indigo-200">
                  Assigned Profile:
                </span>
                <label className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-indigo-700 shadow-2xs ring-1 ring-indigo-200 dark:bg-gray-800 dark:text-indigo-300 dark:ring-indigo-800">
                  <span className="text-[10px] font-semibold text-gray-400">Curriculum:</span>
                  <select
                    value={claim.curriculumType || "Non-NEP"}
                    onChange={(e) =>
                      handleStaffClassificationChange({ curriculumType: e.target.value as CurriculumType })
                    }
                    className="bg-transparent font-bold text-indigo-700 dark:text-indigo-300 outline-none cursor-pointer"
                  >
                    {curriculumOptions.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-gray-700 shadow-2xs ring-1 ring-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:ring-gray-700">
                  <span className="text-[10px] font-semibold text-gray-400">Level:</span>
                  <select
                    value={claim.programLevel || "UG"}
                    onChange={(e) =>
                      handleStaffClassificationChange({ programLevel: e.target.value as ProgramLevel })
                    }
                    className="bg-transparent font-bold text-gray-800 dark:text-white outline-none cursor-pointer"
                  >
                    {levelOptions.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </label>
                <label className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-700 shadow-2xs ring-1 ring-emerald-200 dark:bg-gray-800 dark:text-emerald-300 dark:ring-emerald-800">
                  <span className="text-[10px] font-semibold text-gray-400">Duration:</span>
                  <select
                    value={claim.examHours || "3h"}
                    onChange={(e) =>
                      handleStaffClassificationChange({ examHours: e.target.value as ExamHours })
                    }
                    className="bg-transparent font-bold text-emerald-700 dark:text-emerald-300 outline-none cursor-pointer"
                  >
                    {hourOptions.map((h) => (
                      <option key={h.id} value={h.id}>{h.label}</option>
                    ))}
                  </select>
                </label>
                {(claim.curriculumType || "Non-NEP") === "NEP" && (
                  <label className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-purple-700 shadow-2xs ring-1 ring-purple-200 dark:bg-gray-800 dark:text-purple-300 dark:ring-purple-800">
                    <span className="text-[10px] font-semibold text-gray-400">Credits:</span>
                    <select
                      value={claim.creditTier || "over2"}
                      onChange={(e) =>
                        handleStaffClassificationChange({ creditTier: e.target.value as CreditTier })
                      }
                      className="bg-transparent font-bold text-purple-700 dark:text-purple-300 outline-none cursor-pointer"
                    >
                      <option value="upTo2">≤ 2 Cr</option>
                      <option value="over2">&gt; 2 Cr</option>
                    </select>
                  </label>
                )}
                {assignedRoles.length > 0 &&
                  assignedRoles.map((rk) => {
                    const def = allRoleDefs.find((d) => d.key === rk) || PDF_ROLE_DEFINITIONS.find((d) => d.key === rk);
                    return (
                      <span
                        key={rk}
                        className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white"
                      >
                        {def?.label || rk}
                      </span>
                    );
                  })}
              </div>

              {/* STAFF ROLE SELECTOR: Filtered by Teaching vs Non-Teaching */}
              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/30">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900 dark:text-white">
                      Select Examination Roles You Worked For ({isNonTeachingStaff ? "Non-Teaching" : "Teaching"})
                    </h4>
                    <p className="text-[11px] text-gray-500">
                      Select all applicable roles. Duty fields, program level (UG/PG/PhD), and exam time options appear below automatically.
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {assignedRoles.length} Selected
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectableRoleDefs.map((def) => {
                    const checked = assignedRoles.includes(def.key as BillingRoleKey);
                    return (
                      <button
                        key={def.key}
                        type="button"
                        onClick={() => handleToggleStaffRole(def.key)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                          checked
                            ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                            : "border-gray-300 bg-white text-gray-700 hover:border-indigo-400 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                        }`}
                      >
                        <span>{checked ? "✓" : "+"}</span>
                        <span>{def.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {assignedRoles.length === 0 && (
                <div className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/30 p-5 text-center text-xs font-medium text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/20 dark:text-indigo-300">
                  Please select at least one examination role above to enter your duty counts, program level (UG/PG/PhD), and exam hours.
                </div>
              )}

              {/* SECTION 1: SUPERVISION DUTIES */}
              {showSupervisionSection && (
                <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 dark:border-gray-800 dark:bg-gray-800/30">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                      <Clock className="size-4 text-emerald-600" />
                      <span>1. Supervision Duties Attended</span>
                    </div>
                    <span className="text-[11px] text-gray-500">
                      Scheduled in chart: {claim.assignedSeniorSupDays} Sr Days,{" "}
                      {claim.assignedJuniorSupDays} Jr Sessions
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {hasSrSup && (
                    <div className="rounded-lg border border-emerald-200 bg-white p-3 dark:border-emerald-950 dark:bg-gray-900">
                      <div className="flex items-center justify-between font-bold text-emerald-800 dark:text-emerald-400">
                        <span>Senior Supervisor Duties</span>
                        <div className="flex items-center gap-2">
                          {showPricing && (
                            <span>₹ {srSupTotalAmount.toLocaleString()}</span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setSrSupSlots((prev) => [
                                ...prev,
                                { level: (claim.programLevel as ProgramLevel) || "UG", hours: "3h", count: 0 },
                              ])
                            }
                            className="inline-flex items-center gap-0.5 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                          >
                            <Plus className="size-3" /> Add Slot
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 space-y-2">
                        {srSupSlots.map((slot, idx) => {
                          const slotRate =
                            resolveRoleRateFromRules(activeRules, "senior_supervisor", {
                              curriculumType: slot.curriculum || (claim.curriculumType as CurriculumType) || "Non-NEP",
                              programLevel: slot.level || (claim.programLevel as ProgramLevel) || "UG",
                              examHours: slot.hours,
                              creditTier: (claim.creditTier as CreditTier) || "over2",
                              isExternal,
                            }) || activeRates.seniorSupRate;
                          return (
                            <div key={idx} className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={slot.curriculum || claim.curriculumType || "Non-NEP"}
                                onChange={(e) => {
                                  const nextCurr = e.target.value as CurriculumType;
                                  setSrSupSlots((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, curriculum: nextCurr } : s))
                                  );
                                }}
                                className="h-9 rounded border border-indigo-200 bg-white px-2 text-xs font-bold text-indigo-700 dark:border-gray-700 dark:bg-gray-800 dark:text-indigo-300"
                                title="Curriculum"
                              >
                                {curriculumOptions.map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                              <select
                                value={slot.level || "UG"}
                                onChange={(e) => {
                                  const nextLvl = e.target.value as ProgramLevel;
                                  setSrSupSlots((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, level: nextLvl } : s))
                                  );
                                }}
                                className="h-9 rounded border border-gray-300 bg-white px-2 text-xs font-bold text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                                title="Exam Level"
                              >
                                {levelOptions.map((l) => (
                                  <option key={l} value={l}>{l}</option>
                                ))}
                              </select>
                              <select
                                value={slot.hours}
                                onChange={(e) => {
                                  const nextHrs = e.target.value as ExamHours;
                                  setSrSupSlots((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, hours: nextHrs } : s))
                                  );
                                }}
                                className="h-9 rounded border border-gray-300 bg-white px-2 text-xs font-bold text-emerald-700 dark:border-gray-700 dark:bg-gray-800"
                                title="Exam Time"
                              >
                                {hourOptions.map((h) => (
                                  <option key={h.id} value={h.id}>{h.label}</option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min="0"
                                value={slot.count}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  setSrSupSlots((prev) => {
                                    const next = prev.map((s, i) => (i === idx ? { ...s, count: val } : s));
                                    setAttendedSeniorSupDays(next.reduce((sum, x) => sum + x.count, 0));
                                    return next;
                                  });
                                }}
                                placeholder="Days"
                                className="h-9 flex-1 rounded border border-gray-300 px-3 font-bold dark:border-gray-700 dark:bg-gray-800"
                              />
                              {showPricing && (
                                <span className="text-[11px] font-semibold text-gray-500 whitespace-nowrap">
                                  @ ₹{slotRate}/day
                                </span>
                              )}
                              {srSupSlots.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSrSupSlots((prev) => {
                                      const next = prev.filter((_, i) => i !== idx);
                                      setAttendedSeniorSupDays(next.reduce((sum, x) => sum + x.count, 0));
                                      return next;
                                    })
                                  }
                                  className="p-1 text-red-500 hover:bg-red-50 rounded"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {claim.assignedSeniorSupDates && (
                        <p className="mt-1.5 text-[10px] text-gray-500">
                          Scheduled: {claim.assignedSeniorSupDates}
                        </p>
                      )}
                    </div>
                    )}

                    {hasJrSup && (
                    <div className="rounded-lg border border-indigo-200 bg-white p-3 dark:border-indigo-950 dark:bg-gray-900">
                      <div className="flex items-center justify-between font-bold text-indigo-800 dark:text-indigo-400">
                        <span>Junior Supervisor / Invigilation</span>
                        <div className="flex items-center gap-2">
                          {showPricing && (
                            <span>₹ {jrSupTotalAmount.toLocaleString()}</span>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setJrSupSlots((prev) => [
                                ...prev,
                                { level: (claim.programLevel as ProgramLevel) || "UG", hours: "3h", count: 0 },
                              ])
                            }
                            className="inline-flex items-center gap-0.5 rounded border border-indigo-300 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 hover:bg-indigo-100"
                          >
                            <Plus className="size-3" /> Add Slot
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 space-y-2">
                        {jrSupSlots.map((slot, idx) => {
                          const slotRate =
                            resolveRoleRateFromRules(activeRules, "junior_supervisor", {
                              curriculumType: slot.curriculum || (claim.curriculumType as CurriculumType) || "Non-NEP",
                              programLevel: slot.level || (claim.programLevel as ProgramLevel) || "UG",
                              examHours: slot.hours,
                              creditTier: (claim?.creditTier as CreditTier) || "over2",
                              isExternal,
                            }) || activeRates.juniorSupRate;
                          return (
                            <div key={idx} className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={slot.curriculum || claim.curriculumType || "Non-NEP"}
                                onChange={(e) => {
                                  const nextCurr = e.target.value as CurriculumType;
                                  setJrSupSlots((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, curriculum: nextCurr } : s))
                                  );
                                }}
                                className="h-9 rounded border border-indigo-200 bg-white px-2 text-xs font-bold text-indigo-700 dark:border-gray-700 dark:bg-gray-800 dark:text-indigo-300"
                                title="Curriculum"
                              >
                                {curriculumOptions.map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                              <select
                                value={slot.level || "UG"}
                                onChange={(e) => {
                                  const nextLvl = e.target.value as ProgramLevel;
                                  setJrSupSlots((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, level: nextLvl } : s))
                                  );
                                }}
                                className="h-9 rounded border border-gray-300 bg-white px-2 text-xs font-bold text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                                title="Exam Level"
                              >
                                {levelOptions.map((l) => (
                                  <option key={l} value={l}>{l}</option>
                                ))}
                              </select>
                              <select
                                value={slot.hours}
                                onChange={(e) => {
                                  const nextHrs = e.target.value as ExamHours;
                                  setJrSupSlots((prev) =>
                                    prev.map((s, i) => (i === idx ? { ...s, hours: nextHrs } : s))
                                  );
                                }}
                                className="h-9 rounded border border-gray-300 bg-white px-2 text-xs font-bold text-indigo-700 dark:border-gray-700 dark:bg-gray-800"
                                title="Exam Time"
                              >
                                {hourOptions.map((h) => (
                                  <option key={h.id} value={h.id}>{h.label}</option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min="0"
                                value={slot.count}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  setJrSupSlots((prev) => {
                                    const next = prev.map((s, i) => (i === idx ? { ...s, count: val } : s));
                                    setAttendedJuniorSupDays(next.reduce((sum, x) => sum + x.count, 0));
                                    return next;
                                  });
                                }}
                                placeholder="Sessions"
                                className="h-9 flex-1 rounded border border-gray-300 px-3 font-bold dark:border-gray-700 dark:bg-gray-800"
                              />
                              {showPricing && (
                                <span className="text-[11px] font-semibold text-gray-500 whitespace-nowrap">
                                  @ ₹{slotRate}/sess
                                </span>
                              )}
                              {jrSupSlots.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setJrSupSlots((prev) => {
                                      const next = prev.filter((_, i) => i !== idx);
                                      setAttendedJuniorSupDays(next.reduce((sum, x) => sum + x.count, 0));
                                      return next;
                                    })
                                  }
                                  className="p-1 text-red-500 hover:bg-red-50 rounded"
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {claim.assignedJuniorSupDates && (
                        <p className="mt-1.5 text-[10px] text-gray-500">
                          Scheduled: {claim.assignedJuniorSupDates}
                        </p>
                      )}
                    </div>
                    )}
                  </div>
                </div>
              )}

              {/* ADDITIONAL ASSIGNED ROLES (Paper Setter, Chief Conductor, Lab Support, Peon/Water-man) */}
              {additionalRoleDefs.length > 0 && (
                <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-4 dark:border-purple-900/40 dark:bg-purple-950/20">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                      <Sparkles className="size-4 text-purple-600" />
                      <span>Assigned Examination &amp; Support Duties</span>
                    </div>
                    {showPricing && (
                      <span className="font-bold text-purple-700 dark:text-purple-300">
                        Subtotal: ₹ {additionalDutiesTotal.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {additionalRoleDefs.map((def) => {
                      const slots = getDutySlots(def.key);
                      const roleSubtotal = slots.reduce((s, slot) => {
                        const cnt = Number(slot.count) || 0;
                        if (cnt <= 0) return s;
                        const r = resolveRoleRateFromRules(activeRules, def.key, {
                          curriculumType: slot.curriculum || claim.curriculumType || "Non-NEP",
                          programLevel: slot.level || (claim.programLevel as ProgramLevel) || "UG",
                          examHours: slot.hours || (claim.examHours as ExamHours) || "3h",
                          creditTier: claim.creditTier || "over2",
                          isExternal,
                        });
                        return s + cnt * r;
                      }, 0);
                      const updateRoleSlots = (nextSlots: DutySlotItem[]) => {
                        setRoleSlots((prev) => ({ ...prev, [def.key]: nextSlots }));
                        const totalCount = nextSlots.reduce((sum, x) => sum + (Number(x.count) || 0), 0);
                        setAdditionalDuties((prev) => ({ ...prev, [def.key]: totalCount }));
                      };
                      return (
                        <div
                          key={def.key}
                          className="rounded-lg border border-purple-200 bg-white p-3 dark:border-purple-900/50 dark:bg-gray-900"
                        >
                          <div className="flex items-center justify-between gap-2 font-bold text-gray-800 dark:text-gray-200">
                            <span className="truncate">{def.label}</span>
                            <div className="flex shrink-0 items-center gap-2">
                              {showPricing && (
                                <span className="text-purple-700 dark:text-purple-300">
                                  ₹ {roleSubtotal.toLocaleString()}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateRoleSlots([
                                    ...slots,
                                    {
                                      curriculum: (claim.curriculumType as CurriculumType) || "Non-NEP",
                                      level: (claim.programLevel as ProgramLevel) || "UG",
                                      hours: (claim.examHours as ExamHours) || "3h",
                                      count: 0,
                                    },
                                  ])
                                }
                                className="inline-flex items-center gap-0.5 rounded border border-purple-300 bg-purple-50 px-1.5 py-0.5 text-[10px] font-bold text-purple-700 hover:bg-purple-100"
                                title="Add another slot with different Level / Hours"
                              >
                                <Plus className="size-3" /> Add Slot
                              </button>
                            </div>
                          </div>
                          <div className="mt-2 space-y-2">
                            {slots.map((slot, idx) => {
                              const slotRate = resolveRoleRateFromRules(activeRules, def.key, {
                                curriculumType: slot.curriculum || claim.curriculumType || "Non-NEP",
                                programLevel: slot.level || (claim.programLevel as ProgramLevel) || "UG",
                                examHours: slot.hours || (claim.examHours as ExamHours) || "3h",
                                creditTier: claim.creditTier || "over2",
                                isExternal,
                              });
                              return (
                                <div key={idx} className="flex flex-wrap items-center gap-1.5">
                                  <select
                                    value={slot.curriculum || claim.curriculumType || "Non-NEP"}
                                    onChange={(e) => {
                                      const nextCurr = e.target.value as CurriculumType;
                                      updateRoleSlots(
                                        slots.map((s, i) => (i === idx ? { ...s, curriculum: nextCurr } : s))
                                      );
                                    }}
                                    className="h-9 rounded border border-indigo-200 bg-white px-2 text-xs font-bold text-indigo-700 dark:border-gray-700 dark:bg-gray-800 dark:text-indigo-300"
                                    title="Select Curriculum for this slot"
                                  >
                                    {curriculumOptions.map((c) => (
                                      <option key={c} value={c}>{c}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={slot.level || "UG"}
                                    onChange={(e) => {
                                      const nextLvl = e.target.value as ProgramLevel;
                                      updateRoleSlots(
                                        slots.map((s, i) => (i === idx ? { ...s, level: nextLvl } : s))
                                      );
                                    }}
                                    className="h-9 rounded border border-gray-300 bg-white px-2 text-xs font-bold text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                                    title="Select Program Level for this slot"
                                  >
                                    {levelOptions.map((l) => (
                                      <option key={l} value={l}>{l}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={slot.hours || "3h"}
                                    onChange={(e) => {
                                      const nextHrs = e.target.value as ExamHours;
                                      updateRoleSlots(
                                        slots.map((s, i) => (i === idx ? { ...s, hours: nextHrs } : s))
                                      );
                                    }}
                                    className="h-9 rounded border border-gray-300 bg-white px-2 text-xs font-bold text-purple-700 dark:border-gray-700 dark:bg-gray-800"
                                    title="Select Exam Time for this slot"
                                  >
                                    {hourOptions.map((h) => (
                                      <option key={h.id} value={h.id}>{h.label}</option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    min="0"
                                    value={slot.count}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      updateRoleSlots(
                                        slots.map((s, i) => (i === idx ? { ...s, count: val } : s))
                                      );
                                    }}
                                    className="h-9 min-w-[60px] flex-1 rounded border border-gray-300 px-2.5 font-bold dark:border-gray-700 dark:bg-gray-800"
                                  />
                                  {showPricing && (
                                    <span className="text-[11px] font-semibold text-gray-500">
                                      @₹{slotRate}/{def.unit}
                                    </span>
                                  )}
                                  {slots.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateRoleSlots(slots.filter((_, i) => i !== idx))
                                      }
                                      className="rounded p-1 text-red-500 hover:bg-red-50"
                                      title="Remove slot"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECTION: MODERATION WORK (for moderators) OR EVALUATION & PRACTICAL (for staff) */}
              {showEvaluationSection && (
              <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 dark:border-gray-800 dark:bg-gray-800/30">
                <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                  <FileCheck className="size-4 text-blue-600" />
                  <span>
                    {isModerator
                      ? "1. Moderation Particulars & Allowances"
                      : "2. Evaluation / Assessment & Practical Claims (If Any)"}
                  </span>
                </div>

                {isModerator ? (
                  /* MODERATOR SPECIFIC FIELDS: ONLY Moderated Papers, CAP Days, TA (for external), Other */
                  <div className="mt-3 space-y-4">
                    {/* Multi-Subject Moderation Repeater */}
                    <div className="rounded-lg border border-indigo-100 bg-white p-3 dark:border-indigo-900/40 dark:bg-gray-900/60 shadow-sm">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                          Subjects Moderated & Evaluated:
                        </span>
                        <button
                          type="button"
                          onClick={handleAddPaperItem}
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 transition"
                        >
                          <Plus className="size-3.5" />
                          <span>Add Subject</span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        {paperItems.map((item, index) => {
                          const itemRate = item.rate || claim?.paperRate || activeRates.moderationRate || 20;
                          return (
                            <div
                              key={item.id || index}
                              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-md border border-gray-200 bg-gray-50/50 dark:border-gray-700/60 dark:bg-gray-800/40"
                            >
                              <div className="flex-1 min-w-[140px]">
                                <label className="block text-[10px] font-semibold text-gray-700 dark:text-gray-300">
                                  Subject Name #{index + 1} <span className="text-red-500 font-bold">*</span>:
                                </label>
                                <input
                                  type="text"
                                  value={item.subject}
                                  onChange={(e) => handleUpdatePaperItem(index, { subject: e.target.value })}
                                  placeholder="e.g. Pharmaceutics-I (Required) *"
                                  className={`mt-0.5 w-full rounded border px-2.5 py-1 text-xs font-medium dark:bg-gray-800 dark:text-white transition-colors ${!item.subject.trim() && ((item.count || 0) > 0 || paperItems.length > 1)
                                    ? "border-red-400 bg-red-50/40 text-red-900 placeholder:text-red-400 dark:border-red-500 dark:bg-red-950/30"
                                    : "border-gray-300 bg-white dark:border-gray-600"
                                    }`}
                                />
                              </div>

                              <div className="w-full sm:w-28">
                                <label className="block text-[10px] font-semibold text-gray-500">
                                  Semester:
                                </label>
                                <select
                                  value={item.semester || "Sem-3"}
                                  onChange={(e) => handleUpdatePaperItem(index, { semester: e.target.value })}
                                  className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs font-medium dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                                >
                                  <option value="Sem-1">Sem-1</option>
                                  <option value="Sem-2">Sem-2</option>
                                  <option value="Sem-3">Sem-3</option>
                                  <option value="Sem-4">Sem-4</option>
                                  <option value="Sem-5">Sem-5</option>
                                  <option value="Sem-6">Sem-6</option>
                                  <option value="Sem-7">Sem-7</option>
                                  <option value="Sem-8">Sem-8</option>
                                </select>
                              </div>

                              <div className="w-full sm:w-28">
                                <label className="block text-[10px] font-semibold text-gray-500">
                                  Curriculum:
                                </label>
                                <select
                                  value={(item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP"}
                                  onChange={(e) => {
                                    const newCurr = e.target.value as CurriculumType;
                                    const curLvl = (item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG";
                                    const curHrs = (item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h";
                                    const r = resolveSubjectRowRates(curLvl, curHrs, true, newCurr);
                                    handleUpdatePaperItem(index, { curriculumType: newCurr, ...r });
                                  }}
                                  className="mt-0.5 w-full rounded border border-indigo-200 bg-white px-2 py-1 text-xs font-bold text-indigo-700 dark:border-gray-600 dark:bg-gray-800 dark:text-indigo-300"
                                >
                                  {curriculumOptions.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                  ))}
                                </select>
                              </div>

                              <div className="w-full sm:w-24">
                                <label className="block text-[10px] font-semibold text-gray-500">
                                  Level:
                                </label>
                                <select
                                  value={(item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG"}
                                  onChange={(e) => {
                                    const newLvl = e.target.value as ProgramLevel;
                                    const curHrs = (item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h";
                                    const curCurr = (item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP";
                                    const r = resolveSubjectRowRates(newLvl, curHrs, true, curCurr);
                                    handleUpdatePaperItem(index, { programLevel: newLvl, ...r });
                                  }}
                                  className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs font-bold dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                                >
                                  {levelOptions.map((l) => (
                                    <option key={l} value={l}>{l}</option>
                                  ))}
                                </select>
                              </div>

                              <div className="w-full sm:w-24">
                                <label className="block text-[10px] font-semibold text-gray-500">
                                  Hours:
                                </label>
                                <select
                                  value={(item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h"}
                                  onChange={(e) => {
                                    const newHrs = e.target.value as ExamHours;
                                    const curLvl = (item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG";
                                    const curCurr = (item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP";
                                    const r = resolveSubjectRowRates(curLvl, newHrs, true, curCurr);
                                    handleUpdatePaperItem(index, { examHours: newHrs, ...r });
                                  }}
                                  className="mt-0.5 w-full rounded border border-emerald-300 bg-white px-2 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-700 dark:bg-gray-800 dark:text-emerald-300"
                                >
                                  {hourOptions.map((h) => (
                                    <option key={h.id} value={h.id}>{h.label}</option>
                                  ))}
                                </select>
                              </div>

                              <div className="w-full sm:w-32">
                                <label className="block text-[10px] font-semibold text-gray-500">
                                  {showPricing ? `Papers (@ ₹${itemRate}):` : "Papers Count:"}
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.count || ""}
                                  onChange={(e) =>
                                    handleUpdatePaperItem(index, {
                                      count: Math.max(0, parseInt(e.target.value) || 0),
                                    })
                                  }
                                  placeholder="0"
                                  className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                                />
                              </div>

                              {showPricing && (
                                <div className="w-full sm:w-24 text-right self-center">
                                  <span className="block text-[9px] text-gray-500 uppercase">Subtotal</span>
                                  <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                                    ₹ {((item.count || 0) * itemRate).toLocaleString()}
                                  </span>
                                </div>
                              )}

                              <div className="self-center pt-1 sm:pt-3">
                                <button
                                  type="button"
                                  onClick={() => handleRemovePaperItem(index)}
                                  title="Remove subject"
                                  className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded dark:hover:bg-red-950/40 transition"
                                  disabled={paperItems.length <= 1 && !item.subject && !item.count}
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Summary bar */}
                      <div className="mt-2 flex items-center justify-between rounded bg-gray-100/80 px-2.5 py-1 text-[11px] text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                        <span>
                          Total Subjects: <b>{paperItems.filter((i) => i.subject || i.count > 0).length || 1}</b> • Total Moderated Papers:{" "}
                          <b>{totalPaperCount}</b>
                        </span>
                        {showPricing && (
                          <span className="font-bold text-indigo-700 dark:text-indigo-400">
                            Moderation Remuneration: ₹ {totalSubjectsAmount.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {/* CAP Allowance Days */}
                      <div className="rounded-lg border border-purple-200 bg-purple-50/40 p-3 dark:border-purple-900/40 dark:bg-purple-950/20">
                        <label className="block text-[11px] font-semibold text-purple-900 dark:text-purple-300">
                          {showPricing
                            ? `Central Assessment Program (CAP) Days (₹${claim?.capRate || activeRates.capAllowanceRate}/d):`
                            : "Days Attended CAP (Count):"}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="30"
                          value={capDays || ""}
                          onChange={(e) => setCapDays(Math.max(0, parseInt(e.target.value) || 0))}
                          placeholder="e.g. 1"
                          className="mt-1 w-full rounded border border-purple-300 bg-white px-3 py-1.5 font-bold text-purple-900 dark:border-purple-700 dark:bg-gray-800 dark:text-purple-200"
                        />
                        {capDays > 0 && showPricing && (
                          <span className="text-[10px] font-semibold text-purple-700 dark:text-purple-400">
                            = ₹{(capDays * (claim?.capRate || activeRates.capAllowanceRate)).toLocaleString()}
                          </span>
                        )}
                      </div>

                      {/* Travel Allowance (STRICTLY ONLY FOR EXTERNAL) */}
                      {isExternal && (
                        <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-3 dark:border-sky-900/40 dark:bg-sky-950/20">
                          <label className="block text-[11px] font-semibold text-sky-900 dark:text-sky-300">
                            {showPricing
                              ? `Days Travelled for Moderation (TA @ ₹${claim?.travelRate || activeRates.travelAllowanceRate}/d):`
                              : "Days Travelled to College for Moderation (Count):"}
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="30"
                            value={travelDays || ""}
                            onChange={(e) => setTravelDays(Math.max(0, parseInt(e.target.value) || 0))}
                            placeholder="e.g. 1"
                            className="mt-1 w-full rounded border border-sky-300 bg-white px-3 py-1.5 font-bold text-sky-900 dark:border-sky-700 dark:bg-gray-800 dark:text-sky-200"
                          />
                          {travelDays > 0 && showPricing && (
                            <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-400">
                              = ₹{(travelDays * (claim?.travelRate || activeRates.travelAllowanceRate)).toLocaleString()}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                          {showPricing
                            ? "Other Sanctioned Expenses (₹):"
                            : "Additional Sanctioned Expenses (₹):"}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={otherAmount || ""}
                          onChange={(e) =>
                            setOtherAmount(Math.max(0, parseInt(e.target.value) || 0))
                          }
                          placeholder="0"
                          className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-800"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                          Other Expenses Description / Purpose:
                        </label>
                        <input
                          type="text"
                          value={otherDescription}
                          onChange={(e) => setOtherDescription(e.target.value)}
                          placeholder="e.g. Special Sanctioned Contingency"
                          className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-800"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  /* REGULAR INTERNAL STAFF FIELDS: Multi-Subject Theory, OWP, TW, Other */
                  <div className="mt-3 space-y-4">
                    {/* Multi-Subject Theory, Oral, TW & TT Repeater */}
                    <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5 dark:border-indigo-900/40 dark:bg-gray-900/60 shadow-sm space-y-3">
                      <div className="flex items-center justify-between border-b border-gray-100 pb-2 dark:border-gray-800">
                        <div>
                          <span className="text-xs font-bold text-gray-900 dark:text-gray-100">
                            Subjects Evaluated (Theory, Term Work, Practical, Oral & Test):
                          </span>
                          <p className="text-[10px] text-gray-500">
                            Add each subject evaluated. Enter counts for Theory, TW, Practical, Oral, or Internal Test as applicable.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddPaperItem}
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 transition"
                        >
                          <Plus className="size-3.5" />
                          <span>Add Subject</span>
                        </button>
                      </div>

                      <div className="space-y-3">
                        {paperItems.map((item, index) => {
                          const thRate = item.theoryRate || item.rate || activeRates.theoryAssessmentRate || 16;
                          const twRate = item.twRate || activeRates.twRate || 6;
                          const prRate = item.practicalRate || activeRates.practicalRate || item.owpRate || activeRates.owpRate || 10;
                          const orRate = item.oralRate || activeRates.oralRate || activeRates.owpRate || 10;
                          const projOrRate = item.projectOralRate || activeRates.projectOralRate || 25;
                          const meRate = item.meRate || activeRates.meRate || 100;
                          const ttRate = item.ttRate || activeRates.ttRate || 4;

                          const thCount = item.theoryCount !== undefined ? item.theoryCount : (item.count || 0);
                          const twCount = item.twCount || 0;
                          const prCount = item.practicalCount !== undefined ? item.practicalCount : (item.owpCount || 0);
                          const orCount = item.oralCount || 0;
                          const projOrCount = item.projectOralCount || 0;
                          const meCount = item.meCount || 0;
                          const ttCount = item.ttCount || 0;
                          const rowTotal = (thCount * thRate) + (twCount * twRate) + (prCount * prRate) + (orCount * orRate) + (projOrCount * projOrRate) + (meCount * meRate) + (ttCount * ttRate);

                          return (
                            <div
                              key={item.id || index}
                              className="rounded-lg border border-gray-200 bg-gray-50/60 p-3 dark:border-gray-700/60 dark:bg-gray-800/40 space-y-2.5"
                            >
                              {/* Subject Header & Semester */}
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 border-b border-gray-200/60 pb-2 dark:border-gray-700/60">
                                <div className="flex items-center gap-2 flex-1">
                                  <span className="flex size-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                                    {index + 1}
                                  </span>
                                  <input
                                    type="text"
                                    value={item.subject}
                                    onChange={(e) => handleUpdatePaperItem(index, { subject: e.target.value })}
                                    placeholder="Subject Name (Required) *"
                                    className={`flex-1 rounded border px-2.5 py-1 text-xs font-semibold dark:bg-gray-800 dark:text-white transition-colors ${!item.subject.trim() && (rowTotal > 0 || paperItems.length > 1)
                                      ? "border-red-400 bg-red-50/40 text-red-900 placeholder:text-red-400 dark:border-red-500 dark:bg-red-950/30"
                                      : "border-gray-300 bg-white dark:border-gray-600"
                                      }`}
                                  />
                                  <select
                                    value={item.semester || "Sem-3"}
                                    onChange={(e) => handleUpdatePaperItem(index, { semester: e.target.value })}
                                    className="w-24 rounded border border-gray-300 bg-white px-2 py-1 text-xs font-medium dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                                  >
                                    <option value="Sem-1">Sem-1</option>
                                    <option value="Sem-2">Sem-2</option>
                                    <option value="Sem-3">Sem-3</option>
                                    <option value="Sem-4">Sem-4</option>
                                    <option value="Sem-5">Sem-5</option>
                                    <option value="Sem-6">Sem-6</option>
                                    <option value="Sem-7">Sem-7</option>
                                    <option value="Sem-8">Sem-8</option>
                                  </select>
                                  <select
                                    value={(item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP"}
                                    onChange={(e) => {
                                      const newCurr = e.target.value as CurriculumType;
                                      const curLvl = (item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG";
                                      const curHrs = (item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h";
                                      const r = resolveSubjectRowRates(curLvl, curHrs, false, newCurr);
                                      handleUpdatePaperItem(index, { curriculumType: newCurr, ...r });
                                    }}
                                    className="w-24 rounded border border-indigo-200 bg-white px-2 py-1 text-xs font-bold text-indigo-700 dark:border-gray-600 dark:bg-gray-800 dark:text-indigo-300"
                                    title="Curriculum for this subject"
                                  >
                                    {curriculumOptions.map((c) => (
                                      <option key={c} value={c}>{c}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={(item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG"}
                                    onChange={(e) => {
                                      const newLvl = e.target.value as ProgramLevel;
                                      const curHrs = (item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h";
                                      const curCurr = (item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP";
                                      const r = resolveSubjectRowRates(newLvl, curHrs, false, curCurr);
                                      handleUpdatePaperItem(index, { programLevel: newLvl, ...r });
                                    }}
                                    className="w-20 rounded border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-gray-700 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                                    title="Exam Level for this subject"
                                  >
                                    {levelOptions.map((l) => (
                                      <option key={l} value={l}>{l}</option>
                                    ))}
                                  </select>
                                  <select
                                    value={(item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h"}
                                    onChange={(e) => {
                                      const newHrs = e.target.value as ExamHours;
                                      const curLvl = (item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG";
                                      const curCurr = (item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP";
                                      const r = resolveSubjectRowRates(curLvl, newHrs, false, curCurr);
                                      handleUpdatePaperItem(index, { examHours: newHrs, ...r });
                                    }}
                                    className="w-22 rounded border border-emerald-300 bg-white px-2 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-700 dark:bg-gray-800 dark:text-emerald-300"
                                    title="Exam Duration (Hours) for this subject"
                                  >
                                    {hourOptions.map((h) => (
                                      <option key={h.id} value={h.id}>{h.label}</option>
                                    ))}
                                  </select>
                                </div>

                                <div className="flex items-center gap-3 self-end sm:self-center">
                                  {showPricing && (
                                    <div className="text-right">
                                      <span className="text-[9px] text-gray-500 uppercase block leading-none">Subtotal</span>
                                      <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                                        ₹ {rowTotal.toLocaleString()}
                                      </span>
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleRemovePaperItem(index)}
                                    title="Remove this subject"
                                    className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded dark:hover:bg-red-950/40 transition"
                                    disabled={paperItems.length <= 1 && !item.subject && !thCount && !twCount && !prCount && !orCount}
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* 7 Academic Work Fields: Theory, TW, Practical, Oral, Project Oral, M.E. Remun, TT */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 text-xs">
                                {/* Theory */}
                                <div className="rounded-lg border border-blue-200 bg-white p-2.5 dark:border-blue-900/50 dark:bg-gray-800 flex flex-col justify-between">
                                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-blue-900 dark:text-blue-300">
                                    <span className="whitespace-nowrap">Theory Books</span>
                                    {showPricing && (
                                      <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap">
                                        @ ₹{thRate}/bk
                                      </span>
                                    )}
                                  </div>
                                  <input
                                    type="number"
                                    min="0"
                                    value={thCount || ""}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      handleUpdatePaperItem(index, { theoryCount: val, count: val });
                                    }}
                                    placeholder="0"
                                    className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  {showPricing && (
                                    <span className="block mt-1 text-[10px] text-blue-700 dark:text-blue-400 font-semibold text-right">
                                      = ₹ {(thCount * thRate).toLocaleString()}
                                    </span>
                                  )}
                                </div>

                                {/* Term Work (TW) */}
                                <div className="rounded-lg border border-amber-200 bg-white p-2.5 dark:border-amber-900/50 dark:bg-gray-800 flex flex-col justify-between">
                                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-amber-900 dark:text-amber-300">
                                    <span className="whitespace-nowrap">Term Work (TW)</span>
                                    {showPricing && (
                                      <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                        @ ₹{twRate}/st
                                      </span>
                                    )}
                                  </div>
                                  <input
                                    type="number"
                                    min="0"
                                    value={twCount || ""}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      handleUpdatePaperItem(index, { twCount: val });
                                    }}
                                    placeholder="0"
                                    className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  {showPricing && (
                                    <span className="block mt-1 text-[10px] text-amber-700 dark:text-amber-400 font-semibold text-right">
                                      = ₹ {(twCount * twRate).toLocaleString()}
                                    </span>
                                  )}
                                </div>

                                {/* Practical Exam */}
                                <div className="rounded-lg border border-emerald-200 bg-white p-2.5 dark:border-emerald-900/50 dark:bg-gray-800 flex flex-col justify-between">
                                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                                    <span className="whitespace-nowrap">Practical Exam</span>
                                    {showPricing && (
                                      <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                        @ ₹{prRate}/st
                                      </span>
                                    )}
                                  </div>
                                  <input
                                    type="number"
                                    min="0"
                                    value={prCount || ""}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      handleUpdatePaperItem(index, { practicalCount: val, owpCount: val });
                                    }}
                                    placeholder="0"
                                    className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  {showPricing && (
                                    <span className="block mt-1 text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold text-right">
                                      = ₹ {(prCount * prRate).toLocaleString()}
                                    </span>
                                  )}
                                </div>

                                {/* Oral Exam */}
                                <div className="rounded-lg border border-teal-200 bg-white p-2.5 dark:border-teal-900/50 dark:bg-gray-800 flex flex-col justify-between">
                                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-teal-900 dark:text-teal-300">
                                    <span className="whitespace-nowrap">Oral Exam</span>
                                    {showPricing && (
                                      <span className="text-[10px] font-medium text-teal-600 dark:text-teal-400 whitespace-nowrap">
                                        @ ₹{orRate}/st
                                      </span>
                                    )}
                                  </div>
                                  <input
                                    type="number"
                                    min="0"
                                    value={orCount || ""}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      handleUpdatePaperItem(index, { oralCount: val });
                                    }}
                                    placeholder="0"
                                    className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  {showPricing && (
                                    <span className="block mt-1 text-[10px] text-teal-700 dark:text-teal-400 font-semibold text-right">
                                      = ₹ {(orCount * orRate).toLocaleString()}
                                    </span>
                                  )}
                                </div>

                                {/* Project Oral */}
                                <div className="rounded-lg border border-rose-200 bg-white p-2.5 dark:border-rose-900/50 dark:bg-gray-800 flex flex-col justify-between">
                                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-rose-900 dark:text-rose-300">
                                    <span className="whitespace-nowrap">Project Oral</span>
                                    {showPricing && (
                                      <span className="text-[10px] font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                        @ ₹{projOrRate}/st
                                      </span>
                                    )}
                                  </div>
                                  <input
                                    type="number"
                                    min="0"
                                    value={projOrCount || ""}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      handleUpdatePaperItem(index, { projectOralCount: val });
                                    }}
                                    placeholder="0"
                                    className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  {showPricing && (
                                    <span className="block mt-1 text-[10px] text-rose-700 dark:text-rose-400 font-semibold text-right">
                                      = ₹ {(projOrCount * projOrRate).toLocaleString()}
                                    </span>
                                  )}
                                </div>

                                {/* Remuneration for M.E. */}
                                <div className="rounded-lg border border-fuchsia-200 bg-white p-2.5 dark:border-fuchsia-900/50 dark:bg-gray-800 flex flex-col justify-between">
                                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-fuchsia-900 dark:text-fuchsia-300">
                                    <span className="whitespace-nowrap">Remun M.E.</span>
                                    {showPricing && (
                                      <span className="text-[10px] font-medium text-fuchsia-600 dark:text-fuchsia-400 whitespace-nowrap">
                                        @ ₹{meRate}/st
                                      </span>
                                    )}
                                  </div>
                                  <input
                                    type="number"
                                    min="0"
                                    value={meCount || ""}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      handleUpdatePaperItem(index, { meCount: val });
                                    }}
                                    placeholder="0"
                                    className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  {showPricing && (
                                    <span className="block mt-1 text-[10px] text-fuchsia-700 dark:text-fuchsia-400 font-semibold text-right">
                                      = ₹ {(meCount * meRate).toLocaleString()}
                                    </span>
                                  )}
                                </div>

                                {/* Term Test (IA) */}
                                <div className="rounded-lg border border-purple-200 bg-white p-2.5 dark:border-purple-900/50 dark:bg-gray-800 flex flex-col justify-between">
                                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-purple-900 dark:text-purple-300">
                                    <span className="whitespace-nowrap">Term Test (IA)</span>
                                    {showPricing && (
                                      <span className="text-[10px] font-medium text-purple-600 dark:text-purple-400 whitespace-nowrap">
                                        @ ₹{ttRate}/st
                                      </span>
                                    )}
                                  </div>
                                  <input
                                    type="number"
                                    min="0"
                                    value={ttCount || ""}
                                    onChange={(e) => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      handleUpdatePaperItem(index, { ttCount: val });
                                    }}
                                    placeholder="0"
                                    className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-900 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                  {showPricing && (
                                    <span className="block mt-1 text-[10px] text-purple-700 dark:text-purple-400 font-semibold text-right">
                                      = ₹ {(ttCount * ttRate).toLocaleString()}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Cumulative summary bar across all subjects */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-indigo-50/70 dark:bg-indigo-950/30 px-3 py-1.5 text-[11px] text-indigo-900 dark:text-indigo-200 border border-indigo-100 dark:border-indigo-900/40">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                          <span>Subjects: <b>{paperItems.filter((i) => i.subject || i.count > 0 || i.theoryCount || i.twCount || i.practicalCount || i.oralCount || i.projectOralCount || i.meCount).length || 1}</b></span>
                          <span>• Theory: <b>{totalPaperCount}</b></span>
                          <span>• TW: <b>{totalTwCount}</b></span>
                          <span>• Practical: <b>{totalPracticalCount}</b></span>
                          <span>• Oral: <b>{totalOralCount}</b></span>
                          {totalProjectOralCount > 0 && <span>• Proj Oral: <b>{totalProjectOralCount}</b></span>}
                          {totalMeCount > 0 && <span>• M.E.: <b>{totalMeCount}</b></span>}
                          {totalTtCount > 0 && <span>• Test: <b>{totalTtCount}</b></span>}
                        </div>
                        {showPricing && (
                          <span className="font-bold text-indigo-700 dark:text-indigo-300 text-xs">
                            Evaluation Total: ₹ {totalSubjectsAmount.toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Additional Sanctioned Expenses */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                          {showPricing
                            ? "Other Expenses / Conveyance (₹):"
                            : "Additional Duty Expenses (if sanctioned):"}
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={otherAmount || ""}
                          onChange={(e) =>
                            setOtherAmount(Math.max(0, parseInt(e.target.value) || 0))
                          }
                          placeholder="0"
                          className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-800"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                          Expenses Description (if claiming other expenses):
                        </label>
                        <input
                          type="text"
                          value={otherDescription}
                          onChange={(e) => setOtherDescription(e.target.value)}
                          placeholder="e.g. Sanctioned exam conveyance"
                          className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-800"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              )}

              {/* SECTION 4: BANK ACCOUNT DETAILS */}
              <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-4 dark:border-gray-800 dark:bg-gray-800/30">
                <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white">
                  <Building2 className="size-4 text-purple-600" />
                  <span>3. Bank Account Details (For Remuneration Transfer)</span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                      Bank Account Number <span className="text-red-500">*</span>:
                    </label>
                    <input
                      type="text"
                      required
                      value={bankAccNo}
                      onChange={(e) => setBankAccNo(e.target.value)}
                      placeholder="e.g. 123456789012"
                      className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-1.5 font-mono dark:border-gray-700 dark:bg-gray-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                      Bank Name & Branch:
                    </label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. State Bank of India, Main Branch"
                      className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400">
                      IFSC Code:
                    </label>
                    <input
                      type="text"
                      value={ifscCode}
                      onChange={(e) => setIfscCode(e.target.value)}
                      placeholder="e.g. SBIN0001234"
                      className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-1.5 font-mono dark:border-gray-700 dark:bg-gray-800"
                    />
                  </div>
                </div>
              </div>

              {/* Remarks */}
              <div>
                <label className="block font-semibold text-gray-700 dark:text-gray-300">
                  Faculty Remarks / Additional Information (Optional):
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Any additional information regarding your duty attendance..."
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-gray-700 dark:bg-gray-800"
                />
              </div>

              {/* LIVE ITEMIZED SETTLEMENT BREAKDOWN */}
              {showPricing && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                      Settlement Breakdown ({claim.curriculumType || "Non-NEP"} · {claim.programLevel || "UG"} · {(claim.examHours || "3h").replace("h", " Hrs")})
                    </span>
                    <span className="text-xs font-black text-emerald-800 dark:text-emerald-300">
                      ₹ {calculatedTotal.toLocaleString()}
                    </span>
                  </div>
                  <div className="space-y-1 text-[11px] text-gray-700 dark:text-gray-300">
                    {!isModerator && attendedSeniorSupDays > 0 && (
                      <div className="flex justify-between">
                        <span>Senior Supervisor ({attendedSeniorSupDays} days × ₹{claim.seniorSupRate || activeRates.seniorSupRate})</span>
                        <span className="font-bold">₹ {(attendedSeniorSupDays * (claim.seniorSupRate || activeRates.seniorSupRate)).toLocaleString()}</span>
                      </div>
                    )}
                    {!isModerator && attendedJuniorSupDays > 0 && (
                      <div className="flex justify-between">
                        <span>Junior Supervisor ({attendedJuniorSupDays} sessions × ₹{claim.juniorSupRate || activeRates.juniorSupRate})</span>
                        <span className="font-bold">₹ {(attendedJuniorSupDays * (claim.juniorSupRate || activeRates.juniorSupRate)).toLocaleString()}</span>
                      </div>
                    )}
                    {additionalRoleDefs.flatMap((def) => {
                      const slots = getDutySlots(def.key).filter((s) => (Number(s.count) || 0) > 0);
                      return slots.map((slot, idx) => {
                        const r = resolveRoleRateFromRules(activeRules, def.key, {
                          curriculumType: claim.curriculumType || "Non-NEP",
                          programLevel: slot.level || claim.programLevel || "UG",
                          examHours: slot.hours || claim.examHours || "3h",
                          creditTier: claim.creditTier || "over2",
                          isExternal,
                        });
                        return (
                          <div key={`${def.key}-${idx}`} className="flex justify-between">
                            <span>{def.label} ({slot.level}, {slot.hours} · {slot.count} {def.unit} × ₹{r})</span>
                            <span className="font-bold">₹ {(slot.count * r).toLocaleString()}</span>
                          </div>
                        );
                      });
                    })}
                    {totalSubjectsAmount > 0 && (
                      <div className="flex justify-between">
                        <span>Subject Evaluation / Moderation ({paperItems.length} subject{paperItems.length > 1 ? "s" : ""})</span>
                        <span className="font-bold">₹ {totalSubjectsAmount.toLocaleString()}</span>
                      </div>
                    )}
                    {isExternal && travelDays > 0 && (
                      <div className="flex justify-between">
                        <span>Local Travel Allowance ({travelDays} days × ₹{activeRates.travelAllowanceRate || claim.travelRate || 200})</span>
                        <span className="font-bold">₹ {(travelDays * (activeRates.travelAllowanceRate || claim.travelRate || 200)).toLocaleString()}</span>
                      </div>
                    )}
                    {isModerator && capDays > 0 && (
                      <div className="flex justify-between">
                        <span>CAP Allowance ({capDays} days × ₹{activeRates.capAllowanceRate || claim.capRate || 175})</span>
                        <span className="font-bold">₹ {(capDays * (activeRates.capAllowanceRate || claim.capRate || 175)).toLocaleString()}</span>
                      </div>
                    )}
                    {otherAmount > 0 && (
                      <div className="flex justify-between">
                        <span>Other Sanctioned Expenses</span>
                        <span className="font-bold">₹ {Number(otherAmount).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Total Card & Submit */}
              <div className="flex flex-col gap-4 rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50 p-4 dark:border-indigo-900/50 dark:from-indigo-950/40 dark:to-blue-950/40 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    {showPricing ? "Total Claim Remuneration" : "Duty Attendance Summary"}
                  </span>
                  {showPricing ? (
                    <>
                      <div className="text-2xl font-black text-indigo-950 dark:text-white">
                        ₹ {calculatedTotal.toLocaleString()}
                      </div>
                      <div className="text-[11px] italic text-indigo-600 dark:text-indigo-400">
                        {words}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-base font-bold text-indigo-950 dark:text-white mt-1">
                        {attendedSeniorSupDays} Sr Day(s) • {attendedJuniorSupDays} Jr Session(s)
                        {paperCount > 0 ? ` • ${paperCount} Answer Book(s)` : ""}
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Send className="size-4" />
                  <span>
                    {submitting
                      ? "Submitting Claim..."
                      : showPricing
                        ? "Submit Remuneration Bill"
                        : "Submit Examination Duties"}
                  </span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
