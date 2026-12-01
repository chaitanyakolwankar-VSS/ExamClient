import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import Swal from "sweetalert2";
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileCheck,
  FileEdit,
  Lock,
  Mail,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  BillingService,
  PDF_ROLE_DEFINITIONS,
  getAllRoleDefinitions,
  parsePdfRules,
  parseAssignedRoles,
  parseAdditionalDuties,
  parseAdditionalDutySlots,
  resolveRoleRateFromRules,
  resolveTheoryRateFromRules,
  resolveSubjectEvalRates,
  resolvePharmacyLabAllowanceRates,
  getCurriculumOptions,
  getProgramLevelOptions,
  getExamHourOptions,
  numberToWords,
} from "../../../services/BillingService";
import type {
  BillItem,
  BillingRoleKey,
  CurriculumType,
  DutySlotItem,
  ExamHours,
  ProgramLevel,
  StaffClaimResponse,
} from "../../../services/BillingService";
import type { CreditTier } from "../../../services/PdfPriceSetRules";

interface Props {
  claim: StaffClaimResponse;
  onSaveCorrections: (updated: StaffClaimResponse) => void;
  onApprove: (claim: StaffClaimResponse) => void;
  onPreviewPdf: (claim: StaffClaimResponse) => void;
  onClose: () => void;
}

export default function BillingClaimReviewModal({
  claim,
  onSaveCorrections,
  onApprove,
  onPreviewPdf,
  onClose,
}: Props) {
  const isExternal = claim.roleType === "external" || (claim as any).isExternal === true;
  const isModerator = claim.roleType === "moderator" || isExternal;
  const isApproved = claim.status === "APPROVED";
  const isSubmitted = claim.status === "SUBMITTED";
  const isManualEntry = !isApproved && !isSubmitted;

  const availablePriceSets = useMemo(
    () => BillingService.getPriceSets(claim.collegeId),
    [claim.collegeId]
  );

  const [selectedPriceSetId, setSelectedPriceSetId] = useState<string>(() => {
    const sr = claim.seniorSupRate || 0;
    const jr = claim.juniorSupRate || 0;

    // 1. Direct ID match with rate verification
    if (claim.priceSetId) {
      const idLower = String(claim.priceSetId).trim().toLowerCase();
      const matched = availablePriceSets.find(
        (s) =>
          s.id?.toLowerCase() === idLower ||
          (idLower === "pset_standard_ug" && s.name.toLowerCase().includes("standard")) ||
          (idLower === "pset_pg_master" && s.name.toLowerCase().includes("pg")) ||
          (idLower === "pset_external_visiting" && s.name.toLowerCase().includes("external"))
      );
      if (matched && ((sr === 0 || matched.seniorSupRate === sr) && (jr === 0 || matched.juniorSupRate === jr))) {
        return matched.id;
      }
    }

    // 2. Rate match
    if (sr > 0 || jr > 0) {
      const rateMatch = availablePriceSets.find(
        (s) => (sr === 0 || s.seniorSupRate === sr) && (jr === 0 || s.juniorSupRate === jr)
      );
      if (rateMatch) return rateMatch.id;
    }

    // 3. Fallback ID match
    if (claim.priceSetId) {
      const idLower = String(claim.priceSetId).trim().toLowerCase();
      const matched = availablePriceSets.find(
        (s) =>
          s.id?.toLowerCase() === idLower ||
          (idLower === "pset_standard_ug" && s.name.toLowerCase().includes("standard")) ||
          (idLower === "pset_pg_master" && s.name.toLowerCase().includes("pg")) ||
          (idLower === "pset_external_visiting" && s.name.toLowerCase().includes("external"))
      );
      if (matched) return matched.id;
    }

    // 4. Name match
    if (claim.priceSetName) {
      const nameLower = claim.priceSetName.trim().toLowerCase();
      const matched = availablePriceSets.find(
        (s) => s.name?.trim().toLowerCase() === nameLower
      );
      if (matched) return matched.id;
    }

    return availablePriceSets[0]?.id || "";
  });

  const handlePriceSetChange = (newSetId: string) => {
    setSelectedPriceSetId(newSetId);
    const matched = availablePriceSets.find((s) => s.id === newSetId);
    if (matched) {
      const mRules = parsePdfRules(matched.rulesJson);
      const ctx = {
        curriculumType: claim.curriculumType || "Non-NEP",
        programLevel: claim.programLevel || "UG",
        examHours: claim.examHours || "3h",
        creditTier: claim.creditTier || "over2",
        isExternal,
      };
      const srRate = resolveRoleRateFromRules(mRules, "senior_supervisor", ctx);
      const jrRate = resolveRoleRateFromRules(mRules, "junior_supervisor", ctx);
      const prRate = resolveTheoryRateFromRules(mRules, { ...ctx, isModerator });
      const pracRate = resolveRoleRateFromRules(
        mRules,
        ctx.programLevel === "PG" ? "practical_pg" : "practical_ug",
        ctx
      );
      const subjEval = resolveSubjectEvalRates(mRules, ctx.curriculumType, matched, ctx.examHours);
      const pla = resolvePharmacyLabAllowanceRates(mRules, ctx.curriculumType, ctx.examHours);
      setSeniorSupRate(srRate);
      setJuniorSupRate(jrRate);
      if (isExternal) {
        setTravelRate(pla.allowances.localTravel);
      }
      setCapRate(mRules.nonNep.capAllowance);
      setPaperRate(prRate);
      setTwRate(subjEval.twRate);
      setPracticalRate(subjEval.practicalRate);
      setOralRate(subjEval.oralRate);
      setProjectOralRate(subjEval.projectOralRate);
      setMeRate(subjEval.meRate);
      setOwpRate(subjEval.practicalRate);
      setTtRate(subjEval.ttRate);

      setPaperItems((prev) =>
        prev.map((it) => ({
          ...it,
          rate: prRate,
          theoryRate: prRate,
          twRate: subjEval.twRate,
          practicalRate: subjEval.practicalRate,
          oralRate: subjEval.oralRate,
          projectOralRate: subjEval.projectOralRate,
          meRate: subjEval.meRate,
          ttRate: subjEval.ttRate,
        }))
      );
    }
  };

  // Form state for admin edits
  // Moderator TA & CAP allowances
  const [travelDays, setTravelDays] = useState(
    claim.travelDays !== undefined ? claim.travelDays : isExternal ? 1 : 0
  );
  const [travelRate, setTravelRate] = useState(claim.travelRate || 200);

  const [capDays, setCapDays] = useState(
    claim.capDays !== undefined ? claim.capDays : isModerator ? 1 : 0
  );
  const [capRate, setCapRate] = useState(claim.capRate || 175);

  const [attendedSeniorSupDays, setAttendedSeniorSupDays] = useState(
    claim.attendedSeniorSupDays > 0
      ? claim.attendedSeniorSupDays
      : claim.assignedSeniorSupDays || 0
  );
  const [seniorSupRate, setSeniorSupRate] = useState(
    claim.seniorSupRate || 250
  );

  const [attendedJuniorSupDays, setAttendedJuniorSupDays] = useState(
    claim.attendedJuniorSupDays > 0
      ? claim.attendedJuniorSupDays
      : claim.assignedJuniorSupDays || 0
  );
  const [juniorSupRate, setJuniorSupRate] = useState(
    claim.juniorSupRate || 150
  );

  const [paperCount, setPaperCount] = useState(claim.paperCount || 0);
  const [paperSubject, setPaperSubject] = useState(claim.paperSubject || "");
  const [paperSemester, setPaperSemester] = useState(claim.paperSemester || "");
  const [paperRate, setPaperRate] = useState(claim.paperRate || (isModerator ? 20 : 16));

  const [paperItems, setPaperItems] = useState<BillItem[]>(() => {
    if (claim.paperItems && claim.paperItems.length > 0) {
      return claim.paperItems;
    }
    const defRate = claim.paperRate || (isModerator ? 20 : 16);
    if (
      claim.paperCount > 0 ||
      claim.owpCount > 0 ||
      claim.twCount > 0 ||
      claim.paperSubject ||
      (claim.practicalCount || 0) > 0 ||
      (claim.oralCount || 0) > 0 ||
      (claim.projectOralCount || 0) > 0 ||
      (claim.meCount || 0) > 0
    ) {
      const th = claim.paperCount || 0;
      const ow = claim.owpCount || 0;
      const tw = claim.twCount || 0;
      const pr = claim.practicalCount !== undefined ? claim.practicalCount : ow;
      const orC = claim.oralCount || 0;
      const prOral = claim.projectOralCount || 0;
      const me = claim.meCount || 0;
      const tt = claim.ttCount || 0;
      const total = isModerator
        ? th * defRate
        : th * defRate +
        pr * (claim.practicalRate || claim.owpRate || 10) +
        orC * (claim.oralRate || 10) +
        tw * (claim.twRate || 6) +
        prOral * (claim.projectOralRate || 25) +
        me * (claim.meRate || 100) +
        tt * (claim.ttRate || 4);

      return [
        {
          id: "sub-1",
          subject: claim.paperSubject || "",
          semester: claim.paperSemester || "",
          rate: defRate,
          count: th,
          theoryCount: th,
          theoryRate: defRate,
          owpCount: ow,
          owpRate: claim.owpRate || 10,
          practicalCount: pr,
          practicalRate: claim.practicalRate || claim.owpRate || 10,
          oralCount: orC,
          oralRate: claim.oralRate || 10,
          twCount: tw,
          twRate: claim.twRate || 6,
          projectOralCount: prOral,
          projectOralRate: claim.projectOralRate || 25,
          meCount: me,
          meRate: claim.meRate || 100,
          ttCount: tt,
          ttRate: claim.ttRate || 4,
          total,
        },
      ];
    }
    return [
      {
        id: "sub-1",
        subject: "",
        semester: claim.paperSemester || "",
        rate: defRate,
        count: 0,
        theoryCount: 0,
        theoryRate: defRate,
        twCount: 0,
        twRate: claim.twRate || 6,
        practicalCount: 0,
        practicalRate: claim.practicalRate || claim.owpRate || 10,
        oralCount: 0,
        oralRate: claim.oralRate || claim.owpRate || 10,
        projectOralCount: 0,
        projectOralRate: claim.projectOralRate || 25,
        meCount: 0,
        meRate: claim.meRate || 100,
        owpCount: 0,
        owpRate: claim.owpRate || 10,
        ttCount: 0,
        ttRate: claim.ttRate || 4,
        total: 0,
      },
    ];
  });

  const resolveSubjectRowRates = (
    lvl: ProgramLevel,
    hrs: ExamHours,
    forModerator: boolean,
    curr?: CurriculumType
  ) => {
    const matchedSet = availablePriceSets.find((s) => s.id === selectedPriceSetId) || availablePriceSets[0];
    const currKey = curr || claim.curriculumType || "Non-NEP";
    const subjEval = resolveSubjectEvalRates(activeRules, currKey, matchedSet, hrs, lvl);
    const explicitTheoryBook = !forModerator
      ? activeRules.subjectEvalByCurriculumLevelHours?.[currKey]?.[lvl]?.[hrs]?.theoryBooks ??
        activeRules.subjectEvalByCurriculumHours?.[currKey]?.[hrs]?.theoryBooks
      : undefined;
    const thRate =
      explicitTheoryBook !== undefined
        ? explicitTheoryBook
        : resolveTheoryRateFromRules(activeRules, {
            curriculumType: currKey,
            programLevel: lvl,
            examHours: hrs,
            creditTier: claim.creditTier || "over2",
            isExternal,
            isModerator: forModerator,
          }) || (forModerator ? Number(paperRate) || 20 : Number(paperRate) || 16);
    return {
      rate: thRate,
      theoryRate: thRate,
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
    const curLvl = (claim.programLevel as ProgramLevel) || "UG";
    const curHrs = (claim.examHours as ExamHours) || "3h";
    const curCurr = (claim.curriculumType as CurriculumType) || "Non-NEP";
    const r = resolveSubjectRowRates(curLvl, curHrs, isModerator, curCurr);
    setPaperItems((prev) => [
      ...prev,
      {
        id: "sub-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
        subject: "",
        semester: "Sem-3",
        curriculumType: curCurr,
        programLevel: curLvl,
        examHours: curHrs,
        rate: r.rate,
        count: 0,
        theoryCount: 0,
        theoryRate: r.theoryRate,
        twCount: 0,
        twRate: r.twRate,
        practicalCount: 0,
        practicalRate: r.practicalRate,
        oralCount: 0,
        oralRate: r.oralRate,
        projectOralCount: 0,
        projectOralRate: r.projectOralRate,
        meCount: 0,
        meRate: r.meRate,
        owpCount: 0,
        owpRate: r.owpRate,
        ttCount: 0,
        ttRate: r.ttRate,
        total: 0,
      },
    ]);
  };

  const handleRemovePaperItem = (index: number) => {
    setPaperItems((prev) => {
      const defRate = Number(paperRate) || (isModerator ? 20 : 16);
      if (prev.length <= 1) {
        return [
          {
            id: "sub-1",
            subject: "",
            semester: "Sem-3",
            rate: defRate,
            count: 0,
            theoryCount: 0,
            theoryRate: defRate,
            twCount: 0,
            twRate: Number(twRate) || 6,
            practicalCount: 0,
            practicalRate: Number(practicalRate) || Number(owpRate) || 10,
            oralCount: 0,
            oralRate: Number(oralRate) || Number(owpRate) || 10,
            projectOralCount: 0,
            projectOralRate: Number(projectOralRate) || 25,
            meCount: 0,
            meRate: Number(meRate) || 100,
            owpCount: 0,
            owpRate: Number(owpRate) || 10,
            ttCount: 0,
            ttRate: Number(ttRate) || 4,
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
        const defRate = Number(paperRate) || 20;
        const rate = updated.rate !== undefined && updated.rate > 0 ? updated.rate : defRate;
        const count = Number(updated.count) || 0;
        updated.rate = rate;
        updated.count = count;
        updated.theoryCount = count;
        updated.total = count * rate;
      } else {
        const thRate = updated.theoryRate || updated.rate || Number(paperRate) || 16;
        const tRate = updated.twRate || Number(twRate) || 6;
        const prRate = updated.practicalRate || Number(practicalRate) || updated.owpRate || Number(owpRate) || 10;
        const orRate = updated.oralRate || Number(oralRate) || Number(owpRate) || 10;
        const projOrRate = updated.projectOralRate || Number(projectOralRate) || 25;
        const mRate = updated.meRate || Number(meRate) || 100;
        const ttR = updated.ttRate || Number(ttRate) || 4;

        const thCount = updated.theoryCount !== undefined ? Number(updated.theoryCount) : Number(updated.count) || 0;
        const tCount = Number(updated.twCount) || 0;
        const prCount = updated.practicalCount !== undefined ? Number(updated.practicalCount) : (updated.owpCount ? Number(updated.owpCount) : 0);
        const orCount = Number(updated.oralCount) || 0;
        const projOrCount = Number(updated.projectOralCount) || 0;
        const mCount = Number(updated.meCount) || 0;
        const ttC = Number(updated.ttCount) || 0;

        updated.count = thCount;
        updated.theoryCount = thCount;
        updated.theoryRate = thRate;
        updated.twCount = tCount;
        updated.twRate = tRate;
        updated.practicalCount = prCount;
        updated.practicalRate = prRate;
        updated.oralCount = orCount;
        updated.oralRate = orRate;
        updated.projectOralCount = projOrCount;
        updated.projectOralRate = projOrRate;
        updated.meCount = mCount;
        updated.meRate = mRate;
        updated.owpCount = prCount;
        updated.owpRate = prRate;
        updated.ttCount = ttC;
        updated.ttRate = ttR;

        updated.total = thCount * thRate + tCount * tRate + prCount * prRate + orCount * orRate + projOrCount * projOrRate + mCount * mRate + ttC * ttR;
      }

      next[index] = updated;
      return next;
    });
  };

  const totalPaperCount = useMemo(() => {
    return paperItems.reduce((acc, it) => acc + (Number(it.theoryCount ?? it.count) || 0), 0);
  }, [paperItems]);

  const totalTwCount = useMemo(() => {
    return paperItems.reduce((acc, it) => acc + (Number(it.twCount) || 0), 0);
  }, [paperItems]);

  const totalPracticalCount = useMemo(() => {
    return paperItems.reduce((acc, it) => acc + (it.practicalCount !== undefined ? Number(it.practicalCount) : (it.owpCount ? Number(it.owpCount) : 0)), 0);
  }, [paperItems]);

  const totalOralCount = useMemo(() => {
    return paperItems.reduce((acc, it) => acc + (Number(it.oralCount) || 0), 0);
  }, [paperItems]);

  const totalProjectOralCount = useMemo(() => {
    return paperItems.reduce((acc, it) => acc + (Number(it.projectOralCount) || 0), 0);
  }, [paperItems]);

  const totalMeCount = useMemo(() => {
    return paperItems.reduce((acc, it) => acc + (Number(it.meCount) || 0), 0);
  }, [paperItems]);

  const totalTtCount = useMemo(() => {
    return paperItems.reduce((acc, it) => acc + (Number(it.ttCount) || 0), 0);
  }, [paperItems]);

  const totalSubjectsAmount = useMemo(() => {
    return paperItems.reduce((acc, it) => acc + (Number(it.total) || 0), 0);
  }, [paperItems]);

  const [practicalRate, setPracticalRate] = useState(claim.practicalRate || claim.owpRate || 10);
  const [oralRate, setOralRate] = useState(claim.oralRate || claim.owpRate || 10);
  const [projectOralRate, setProjectOralRate] = useState(claim.projectOralRate || 25);
  const [meRate, setMeRate] = useState(claim.meRate || 100);
  const [owpCount, setOwpCount] = useState(claim.owpCount || 0);
  const [owpSubject, setOwpSubject] = useState(claim.owpSubject || "");
  const [owpRate, setOwpRate] = useState(claim.owpRate || 10);

  const [twCount, setTwCount] = useState(claim.twCount || 0);
  const [twRate, setTwRate] = useState(claim.twRate || 6);

  const [ttCount, setTtCount] = useState(claim.ttCount || 0);
  const [ttRate, setTtRate] = useState(claim.ttRate || 4);

  const [otherAmount, setOtherAmount] = useState(claim.otherAmount || 0);
  const [otherDescription, setOtherDescription] = useState(
    claim.otherDescription || ""
  );

  const [bankAccNo, setBankAccNo] = useState(claim.bankAccNo || "");
  const [bankName, setBankName] = useState(claim.bankName || "");
  const [ifscCode, setIfscCode] = useState(claim.ifscCode || "");

  const [adminRemarks, setAdminRemarks] = useState(claim.adminRemarks || "");
  const [curriculumType, setCurriculumType] = useState<CurriculumType>(
    (claim.curriculumType as CurriculumType) || "Non-NEP"
  );
  const [programLevel, setProgramLevel] = useState<ProgramLevel>(
    (claim.programLevel as ProgramLevel) || "UG"
  );
  const [examHours, setExamHours] = useState<ExamHours>(
    (claim.examHours as ExamHours) || "3h"
  );
  const [creditTier, setCreditTier] = useState<CreditTier>(
    (claim.creditTier as CreditTier) || "over2"
  );
  const [additionalDuties, setAdditionalDuties] = useState<Record<string, number>>(() =>
    parseAdditionalDuties(claim.additionalDutiesJson)
  );
  const [roleSlots, setRoleSlots] = useState<Record<string, DutySlotItem[]>>(() =>
    parseAdditionalDutySlots(claim.additionalDutiesJson)
  );

  const [assignedRoles, setAssignedRoles] = useState<BillingRoleKey[]>(() =>
    parseAssignedRoles(claim.assignedRolesJson)
  );

  const activeRules = useMemo(() => {
    const matched = availablePriceSets.find((s) => s.id === selectedPriceSetId) || availablePriceSets[0];
    return parsePdfRules(matched?.rulesJson);
  }, [availablePriceSets, selectedPriceSetId]);

  const allRoleDefsForSelect = useMemo(() => getAllRoleDefinitions(activeRules), [activeRules]);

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
    return allRoleDefsForSelect.filter((d) =>
      isNonTeachingStaff ? d.group === "support" : d.group === "supervision" || d.group === "evaluation"
    );
  }, [allRoleDefsForSelect, isNonTeachingStaff]);

  const handleToggleRole = (roleKey: string) => {
    if (isApproved) return;
    setAssignedRoles((prev) =>
      prev.includes(roleKey as BillingRoleKey)
        ? prev.filter((k) => k !== roleKey)
        : [...prev, roleKey as BillingRoleKey]
    );
  };

  const hasSrSup = isNonTeachingStaff ? false : assignedRoles.length === 0 ? !isModerator : assignedRoles.includes("senior_supervisor");
  const hasJrSup = isNonTeachingStaff ? false : assignedRoles.length === 0 ? !isModerator : assignedRoles.includes("junior_supervisor");
  const showSupervisionSection = !isNonTeachingStaff && (isModerator || hasSrSup || hasJrSup);
  const showEvaluationSection =
    !isNonTeachingStaff &&
    (assignedRoles.length === 0 ||
      assignedRoles.includes("internal_examiner") ||
      assignedRoles.includes("external_examiner") ||
      assignedRoles.includes("moderator"));

  const allRoleDefs = useMemo(() => getAllRoleDefinitions(activeRules), [activeRules]);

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
      (d) => (extraKeys.includes(d.key) || d.isCustom) && assignedRoles.includes(d.key as BillingRoleKey)
    );
  }, [allRoleDefs, assignedRoles]);

  const curriculumOptions = useMemo(() => getCurriculumOptions(activeRules), [activeRules]);
  const levelOptions = useMemo(() => getProgramLevelOptions(activeRules), [activeRules]);
  const hourOptions = useMemo(() => getExamHourOptions(activeRules), [activeRules]);

  const handleAdminClassificationChange = (
    patch: Partial<{ curriculumType: CurriculumType; programLevel: ProgramLevel; examHours: ExamHours; creditTier: CreditTier }>
  ) => {
    if (isApproved) return;
    const nextCurr = patch.curriculumType ?? curriculumType;
    const nextLvl = patch.programLevel ?? programLevel;
    const nextHrs = patch.examHours ?? examHours;
    const nextCredit = patch.creditTier ?? creditTier;

    if (patch.curriculumType !== undefined) setCurriculumType(nextCurr);
    if (patch.programLevel !== undefined) setProgramLevel(nextLvl);
    if (patch.examHours !== undefined) setExamHours(nextHrs);
    if (patch.creditTier !== undefined) setCreditTier(nextCredit);

    const base = availablePriceSets.find((s) => s.id === selectedPriceSetId) || availablePriceSets[0];
    const nextCtx = {
      curriculumType: nextCurr,
      programLevel: nextLvl,
      examHours: nextHrs,
      creditTier: nextCredit,
      isExternal,
    };
    const subjEval = resolveSubjectEvalRates(activeRules, nextCurr, base, nextHrs, nextLvl);
    const pla = resolvePharmacyLabAllowanceRates(activeRules, nextCurr, nextHrs, nextLvl);
    const explicitTheoryBook = !isModerator
      ? activeRules.subjectEvalByCurriculumLevelHours?.[nextCurr]?.[nextLvl]?.[nextHrs]?.theoryBooks ??
        activeRules.subjectEvalByCurriculumHours?.[nextCurr]?.[nextHrs]?.theoryBooks
      : undefined;
    const nextPaperRate =
      explicitTheoryBook !== undefined
        ? explicitTheoryBook
        : resolveTheoryRateFromRules(activeRules, { ...nextCtx, isModerator }) || paperRate;

    setSeniorSupRate(resolveRoleRateFromRules(activeRules, "senior_supervisor", nextCtx) || seniorSupRate);
    setJuniorSupRate(resolveRoleRateFromRules(activeRules, "junior_supervisor", nextCtx) || juniorSupRate);
    setPaperRate(nextPaperRate);
    setPracticalRate(subjEval.practicalRate);
    setOwpRate(subjEval.practicalRate);
    setOralRate(subjEval.oralRate);
    setProjectOralRate(subjEval.projectOralRate);
    setMeRate(subjEval.meRate);
    setTwRate(subjEval.twRate);
    setTtRate(subjEval.ttRate);
    setTravelRate(pla.allowances.localTravel);
    setCapRate(activeRules.nonNep.capAllowance);
  };

  const getDutySlots = (key: string): DutySlotItem[] => {
    const existing = roleSlots[key];
    if (existing && existing.length > 0) return existing;
    return [
      {
        curriculum: curriculumType,
        level: programLevel,
        hours: examHours,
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
          curriculumType: slot.curriculum || curriculumType,
          programLevel: slot.level || programLevel,
          examHours: slot.hours || examHours,
          creditTier,
          isExternal,
        });
        return s + cnt * rate;
      }, 0);
      return sum + roleSum;
    }, 0);
  }, [additionalRoleDefs, additionalDuties, roleSlots, activeRules, curriculumType, programLevel, examHours, creditTier, isExternal]);

  // Live total calculation
  const calculatedTotal = useMemo(() => {
    if (isModerator) {
      const trav = isExternal ? (Number(travelDays) || 0) * (Number(travelRate) || 200) : 0;
      const cap = (Number(capDays) || 0) * (Number(capRate) || 175);
      const papers = totalSubjectsAmount;
      const other = Number(otherAmount) || 0;
      return Math.round(trav + cap + papers + additionalDutiesTotal + other);
    }

    const sr = hasSrSup ? (Number(attendedSeniorSupDays) || 0) * (Number(seniorSupRate) || 165) : 0;
    const jr = hasJrSup ? (Number(attendedJuniorSupDays) || 0) * (Number(juniorSupRate) || 115) : 0;
    const subjects = showEvaluationSection ? totalSubjectsAmount : 0;
    const other = Number(otherAmount) || 0;
    return Math.round(sr + jr + subjects + additionalDutiesTotal + other);
  }, [
    isModerator,
    isExternal,
    hasSrSup,
    hasJrSup,
    showEvaluationSection,
    travelDays,
    travelRate,
    capDays,
    capRate,
    attendedSeniorSupDays,
    seniorSupRate,
    attendedJuniorSupDays,
    juniorSupRate,
    totalSubjectsAmount,
    additionalDutiesTotal,
    otherAmount,
  ]);

  const words = useMemo(() => numberToWords(calculatedTotal), [calculatedTotal]);

  const getCurrentClaimPayload = (): StaffClaimResponse => {
    const validItems = paperItems.filter(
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
    const sumTheory = validItems.reduce((acc, it) => acc + (Number(it.theoryCount ?? it.count) || 0), 0);
    const sumTw = validItems.reduce((acc, it) => acc + (Number(it.twCount) || 0), 0);
    const sumPractical = validItems.reduce((acc, it) => acc + (it.practicalCount !== undefined ? Number(it.practicalCount) : (it.owpCount ? Number(it.owpCount) : 0)), 0);
    const sumOral = validItems.reduce((acc, it) => acc + (Number(it.oralCount) || 0), 0);
    const sumProjectOral = validItems.reduce((acc, it) => acc + (Number(it.projectOralCount) || 0), 0);
    const sumMe = validItems.reduce((acc, it) => acc + (Number(it.meCount) || 0), 0);
    const sumTt = validItems.reduce((acc, it) => acc + (Number(it.ttCount) || 0), 0);
    const subjects = validItems.map((it) => it.subject.trim()).filter(Boolean).join(", ");
    const primarySem = validItems[0]?.semester || paperSemester || "Sem-3";

    return {
      ...claim,
      roleType: claim.roleType,
      status: isApproved ? "APPROVED" : "SUBMITTED",
      submittedAt: claim.submittedAt || new Date().toISOString(),
      travelDays: isExternal ? Number(travelDays) || 0 : 0,
      travelRate: isExternal ? Number(travelRate) || 200 : 0,
      capDays: Number(capDays) || 0,
      capRate: Number(capRate) || 175,
      attendedSeniorSupDays: Number(attendedSeniorSupDays) || 0,
      seniorSupRate: Number(seniorSupRate) || 250,
      attendedJuniorSupDays: Number(attendedJuniorSupDays) || 0,
      juniorSupRate: Number(juniorSupRate) || 150,
      paperItems: validItems.length > 0 ? validItems : paperItems,
      paperCount: sumTheory,
      paperSubject: subjects,
      paperSemester: primarySem,
      paperRate: Number(paperRate) || (isModerator ? 20 : 16),
      twCount: sumTw,
      twRate: Number(twRate) || 6,
      practicalCount: sumPractical,
      practicalRate: Number(practicalRate) || Number(owpRate) || 10,
      oralCount: sumOral,
      oralRate: Number(oralRate) || Number(owpRate) || 10,
      projectOralCount: sumProjectOral,
      projectOralRate: Number(projectOralRate) || 25,
      meCount: sumMe,
      meRate: Number(meRate) || 100,
      owpCount: sumPractical,
      owpSubject: subjects,
      owpRate: Number(owpRate) || 10,
      ttCount: sumTt,
      ttRate: Number(ttRate) || 4,
      otherAmount: Number(otherAmount) || 0,
      otherDescription: otherDescription.trim(),
      bankAccNo: bankAccNo.trim(),
      bankName: bankName.trim(),
      ifscCode: ifscCode.trim(),
      adminRemarks: adminRemarks.trim(),
      curriculumType,
      programLevel,
      examHours,
      creditTier,
      assignedRolesJson: JSON.stringify(assignedRoles),
      additionalDutiesJson: JSON.stringify({ ...additionalDuties, __slots: roleSlots }),
      priceSetId: availablePriceSets.find((s) => s.id === selectedPriceSetId)?.id || claim.priceSetId,
      priceSetName: availablePriceSets.find((s) => s.id === selectedPriceSetId)?.name || claim.priceSetName,
      showPricingToStaff: availablePriceSets.find((s) => s.id === selectedPriceSetId)?.showPricingToStaff ?? claim.showPricingToStaff,
      grandTotal: calculatedTotal,
      amountInWords: words,
    };
  };

  const validateSubjectNames = (): boolean => {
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
          text: `Please enter the Subject Name for Subject #${i + 1} (${it.semester || "Sem-3"}) before saving.`,
          confirmButtonColor: "#4f46e5",
        });
        return false;
      }
    }
    return true;
  };

  const handleSave = () => {
    if (!validateSubjectNames()) return;
    const updated = getCurrentClaimPayload();
    onSaveCorrections(updated);
    Swal.fire({
      icon: "success",
      title: "Corrections Saved",
      text: `Saved corrections for ${claim.staffName}`,
      showConfirmButton: false,
      timer: 1800,
    });
  };

  const handleApproveClick = async () => {
    if (!validateSubjectNames()) return;
    const confirm = await Swal.fire({
      title: `Approve Claim & Generate Bill?`,
      html: `<div style="text-align: left; font-size: 13px;">
        <p>Officially sanction remuneration of <b>₹ ${calculatedTotal.toLocaleString()}</b> for <b>${claim.staffName}</b>?</p>
        <div style="margin-top: 10px; padding: 10px 12px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; color: #166534; font-size: 12px; line-height: 1.45;">
          ✓ An official sequential bill number will be generated.<br/>
          ✓ An email containing the approved bill report download link <b>(active for 7 days)</b> will be dispatched to <b>${claim.email || "faculty email"}</b>.
        </div>
      </div>`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#10b981",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes, Approve & Send Bill",
      cancelButtonText: "Cancel",
    });

    if (!confirm.isConfirmed) return;
    const updated = getCurrentClaimPayload();
    onApprove(updated);
  };

  useEffect(() => {
    const origOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = origOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="swal-modal-overlay transition-opacity duration-200"
      style={{
        position: "fixed",
        inset: 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 99999,
        backgroundColor: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        boxSizing: "border-box",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative z-10 flex max-h-[90vh] w-full max-w-5xl xl:max-w-6xl flex-col rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
              {isManualEntry ? (
                <FileEdit className="size-4 text-emerald-600" />
              ) : (
                <Edit3 className="size-4 text-indigo-600" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
                  {isApproved
                    ? "Official Remuneration Bill (Approved & Locked)"
                    : isSubmitted
                      ? "Review & Approve Staff Claim Data"
                      : "Fill Remuneration Claim Form (Admin Manual Entry)"}
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${isApproved
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    : isSubmitted
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                    }`}
                >
                  {isApproved
                    ? `Approved & Locked (Bill No: ${claim.savedBillNo || "Generated"})`
                    : isSubmitted
                      ? "Response Submitted (Needs Review)"
                      : claim.status === "LINK_SENT"
                        ? "Link Sent (Can Fill Manually)"
                        : claim.status === "STOPPED"
                          ? "Link Stopped (Can Resend or Fill Manually)"
                          : "Manual Entry (Not Sent)"}
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Staff member: <b>{claim.staffName}</b> ({claim.department}) • Session:{" "}
                {claim.sessionName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onPreviewPdf(getCurrentClaimPayload());
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 text-xs font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 cursor-pointer"
            >
              <Eye className="size-3.5 text-indigo-600" />
              <span>Preview PDF</span>
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6 text-sm text-gray-800 dark:text-gray-200">
          {/* Faculty Profile Bar (Identical to User View) */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-800/50 sm:grid-cols-5">
            <div>
              <span className="text-[11px] text-gray-500 dark:text-gray-400">Faculty Name:</span>
              <p className="font-bold text-gray-900 dark:text-white">{claim.staffName}</p>
            </div>
            <div>
              <span className="text-[11px] text-gray-500 dark:text-gray-400">
                {isExternal ? "College Name:" : "Employee Code:"}
              </span>
              <p className="font-bold text-gray-900 dark:text-white">
                {isExternal ? claim.collegeName || claim.department || "Visiting Faculty" : claim.employeeCode || "-"}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-gray-500 dark:text-gray-400">Department / Branch:</span>
              <p className="font-bold text-gray-900 dark:text-white">{claim.department || "Administration"}</p>
            </div>
            <div>
              <span className="text-[11px] text-gray-500 dark:text-gray-400">Role / Designation:</span>
              <p className="font-bold text-gray-900 dark:text-white">
                {isExternal
                  ? "External Visiting Moderator"
                  : claim.roleType === "moderator"
                    ? "Internal Moderator"
                    : claim.designation || "Staff"}
              </p>
            </div>
            <div>
              <span className="text-[11px] text-gray-500 dark:text-gray-400">Rate Profile:</span>
              <p className="font-bold text-gray-900 dark:text-white">
                {(() => {
                  const raw = availablePriceSets.find((s) => s.id === selectedPriceSetId)?.name || claim.priceSetName || "Standard University Rates";
                  return raw.trim().toLowerCase() === "remuneration rates" ? "Standard University Rates" : raw;
                })()}
              </p>
            </div>
          </div>

          {/* Note Banner */}
          <div className={`rounded-xl border p-3.5 ${isApproved
            ? "border-emerald-200 bg-emerald-50/80 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300"
            : isSubmitted
              ? "border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300"
              : "border-blue-200 bg-blue-50/80 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/20 dark:text-blue-300"
            }`}>
            <div className="flex items-center gap-2 font-semibold">
              {isApproved ? (
                <Lock className="size-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Sparkles className="size-4" />
              )}
              <span>
                {isApproved
                  ? "Approved & Finalized Remuneration Bill"
                  : isSubmitted
                    ? "Admin Verification & Correction Interface"
                    : "Admin Manual Claim Entry Form"}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed">
              {isApproved
                ? `This remuneration claim has been officially approved and locked (Bill No: ${claim.savedBillNo || "Generated"}). All rates, examination duties, and bank account particulars are finalized and cannot be updated.`
                : isSubmitted
                  ? "The faculty member submitted their remuneration claim. If any of the data is incorrect or needs adjustment, you can edit it directly below. Approving will generate the official bill PDF."
                  : "Enter the duty attendances, evaluated subject breakdown, allowances, and bank account details directly on behalf of the faculty. You can save the claim as submitted or immediately approve it."}
            </p>
          </div>

          {/* ASSIGNED PROFILE & CHECKED ROLES BANNER */}
          <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 dark:border-indigo-900/50 dark:bg-indigo-950/30">
            <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200">
              Assigned Profile:
            </span>
            <label className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-indigo-700 shadow-2xs ring-1 ring-indigo-200 dark:bg-gray-800 dark:text-indigo-300 dark:ring-indigo-800">
              <span className="text-xs font-medium text-gray-500">Curriculum:</span>
              <select
                disabled={isApproved}
                value={curriculumType}
                onChange={(e) =>
                  handleAdminClassificationChange({ curriculumType: e.target.value as CurriculumType })
                }
                className="bg-transparent text-xs font-bold text-indigo-700 dark:text-indigo-300 outline-none cursor-pointer disabled:cursor-not-allowed"
              >
                {curriculumOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-gray-700 shadow-2xs ring-1 ring-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:ring-gray-700">
              <span className="text-xs font-medium text-gray-500">Level:</span>
              <select
                disabled={isApproved}
                value={programLevel}
                onChange={(e) =>
                  handleAdminClassificationChange({ programLevel: e.target.value as ProgramLevel })
                }
                className="bg-transparent text-xs font-bold text-gray-800 dark:text-white outline-none cursor-pointer disabled:cursor-not-allowed"
              >
                {levelOptions.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-emerald-700 shadow-2xs ring-1 ring-emerald-200 dark:bg-gray-800 dark:text-emerald-300 dark:ring-emerald-800">
              <span className="text-xs font-medium text-gray-500">Duration:</span>
              <select
                disabled={isApproved}
                value={examHours}
                onChange={(e) =>
                  handleAdminClassificationChange({ examHours: e.target.value as ExamHours })
                }
                className="bg-transparent text-xs font-bold text-emerald-700 dark:text-emerald-300 outline-none cursor-pointer disabled:cursor-not-allowed"
              >
                {hourOptions.map((h) => (
                  <option key={h.id} value={h.id}>{h.label}</option>
                ))}
              </select>
            </label>
            {curriculumType === "NEP" && (
              <label className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-purple-700 shadow-2xs ring-1 ring-purple-200 dark:bg-gray-800 dark:text-purple-300 dark:ring-purple-800">
                <span className="text-xs font-medium text-gray-500">Credits:</span>
                <select
                  disabled={isApproved}
                  value={creditTier}
                  onChange={(e) =>
                    handleAdminClassificationChange({ creditTier: e.target.value as CreditTier })
                  }
                  className="bg-transparent text-xs font-bold text-purple-700 dark:text-purple-300 outline-none cursor-pointer disabled:cursor-not-allowed"
                >
                  <option value="upTo2">≤ 2 Cr</option>
                  <option value="over2">&gt; 2 Cr</option>
                </select>
              </label>
            )}
            {assignedRoles.map((rk) => {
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

          {/* ADMIN ROLE SELECTOR (Filtered by Teaching vs Non-Teaching) */}
          {!isApproved && (
            <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-800/30">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white">
                    Select Examination Roles ({isNonTeachingStaff ? "Non-Teaching" : "Teaching"})
                  </h4>
                  <p className="text-[11px] text-gray-500">
                    Add or remove roles for this staff member. Duty fields appear below automatically.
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
                      onClick={() => handleToggleRole(def.key)}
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
          )}

          {/* SECTION 1: SUPERVISION OR MODERATION ALLOWANCES */}
          {showSupervisionSection && (
            <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Clock className="size-4 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {isExternal
                      ? "1. Moderator Travel Allowance (T.A.) & CAP Attendance"
                      : isModerator
                        ? "1. Central Assessment Program (CAP) Attendance"
                        : "1. Supervision Duties in this Session"}
                  </span>
                </h3>
                <span className="text-[11px] text-gray-500">
                  {isExternal
                    ? "Conveyance & Central Assessment Program Days"
                    : isModerator
                      ? "Central Assessment Program Days (Internal Staff)"
                      : `Assigned from Supervision Letter: ${claim.assignedSeniorSupDays} Sr Days, ${claim.assignedJuniorSupDays} Jr Sessions`}
                </span>
              </div>

              {isModerator ? (
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Travel Allowance */}
                  {isExternal && (
                    <div className="rounded-lg border border-sky-200 bg-white p-3 dark:border-sky-950 dark:bg-gray-900">
                      <div className="flex items-center justify-between text-xs font-bold text-sky-800 dark:text-sky-400">
                        <span>Travel Allowance (T.A. Conveyance)</span>
                        <span>₹ {(Number(travelDays) || 0) * (Number(travelRate) || 200)}</span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                            Days Travelled for Moderation:
                          </label>
                          <input
                            type="number"
                            min="0"
                            disabled={isApproved}
                            value={travelDays}
                            onChange={(e) =>
                              setTravelDays(Math.max(0, parseInt(e.target.value) || 0))
                            }
                            className="mt-0.5 w-full rounded border border-sky-300 px-2 py-1 text-xs font-bold text-sky-900 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-sky-700 dark:bg-gray-800 dark:text-sky-300 dark:disabled:bg-gray-800/80"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-gray-500">Rate / Day (₹):</label>
                          <input
                            type="number"
                            min="0"
                            disabled={isApproved}
                            value={travelRate}
                            onChange={(e) =>
                              setTravelRate(Math.max(0, parseInt(e.target.value) || 0))
                            }
                            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-xs disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* CAP Allowance */}
                  <div
                    className={`rounded-lg border border-purple-200 bg-white p-3 dark:border-purple-950 dark:bg-gray-900 ${!isExternal ? "sm:col-span-2" : ""
                      }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-purple-800 dark:text-purple-400">
                      <span>Central Assessment Program (CAP)</span>
                      <span>₹ {(Number(capDays) || 0) * (Number(capRate) || 175)}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-gray-700 dark:text-gray-300">
                          Days Attended CAP:
                        </label>
                        <input
                          type="number"
                          min="0"
                          disabled={isApproved}
                          value={capDays}
                          onChange={(e) =>
                            setCapDays(Math.max(0, parseInt(e.target.value) || 0))
                          }
                          className="mt-0.5 w-full rounded border border-purple-300 px-2 py-1 text-xs font-bold text-purple-900 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-purple-700 dark:bg-gray-800 dark:text-purple-300 dark:disabled:bg-gray-800/80"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-gray-500">Rate / Day (₹):</label>
                        <input
                          type="number"
                          min="0"
                          disabled={isApproved}
                          value={capRate}
                          onChange={(e) =>
                            setCapRate(Math.max(0, parseInt(e.target.value) || 0))
                          }
                          className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-xs disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Senior Supervision */}
                  {hasSrSup && (
                    <div className="rounded-lg border border-emerald-200 bg-white p-3 dark:border-emerald-950 dark:bg-gray-900">
                      <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-400">
                        <span>Senior Supervisor Duties</span>
                        <span>₹ {attendedSeniorSupDays * seniorSupRate}</span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-gray-500">Attended Days:</label>
                          <input
                            type="number"
                            min="0"
                            disabled={isApproved}
                            value={attendedSeniorSupDays}
                            onChange={(e) =>
                              setAttendedSeniorSupDays(Math.max(0, parseInt(e.target.value) || 0))
                            }
                            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-xs font-bold disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-gray-500">Rate / Day (₹):</label>
                          <input
                            type="number"
                            min="0"
                            disabled={isApproved}
                            value={seniorSupRate}
                            onChange={(e) =>
                              setSeniorSupRate(Math.max(0, parseInt(e.target.value) || 0))
                            }
                            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-xs disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                          />
                        </div>
                      </div>
                      {claim.assignedSeniorSupDates && (
                        <p className="mt-2 text-[10px] text-gray-500">
                          Scheduled Dates: {claim.assignedSeniorSupDates}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Junior Supervision */}
                  {hasJrSup && (
                    <div className="rounded-lg border border-indigo-200 bg-white p-3 dark:border-indigo-950 dark:bg-gray-900">
                      <div className="flex items-center justify-between text-xs font-bold text-indigo-800 dark:text-indigo-400">
                        <span>Junior Supervisor / Invigilation</span>
                        <span>₹ {attendedJuniorSupDays * juniorSupRate}</span>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[11px] text-gray-500">Attended Sessions:</label>
                          <input
                            type="number"
                            min="0"
                            disabled={isApproved}
                            value={attendedJuniorSupDays}
                            onChange={(e) =>
                              setAttendedJuniorSupDays(Math.max(0, parseInt(e.target.value) || 0))
                            }
                            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-xs font-bold disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] text-gray-500">Rate / Session (₹):</label>
                          <input
                            type="number"
                            min="0"
                            disabled={isApproved}
                            value={juniorSupRate}
                            onChange={(e) =>
                              setJuniorSupRate(Math.max(0, parseInt(e.target.value) || 0))
                            }
                            className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-xs disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                          />
                        </div>
                      </div>
                      {claim.assignedJuniorSupDates && (
                        <p className="mt-2 text-[10px] text-gray-500">
                          Scheduled Sessions: {claim.assignedJuniorSupDates}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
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
                <span className="font-bold text-purple-700 dark:text-purple-300">
                  Subtotal: ₹ {additionalDutiesTotal.toLocaleString()}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {additionalRoleDefs.map((def) => {
                  const slots = getDutySlots(def.key);
                  const roleSubtotal = slots.reduce((s, slot) => {
                    const cnt = Number(slot.count) || 0;
                    if (cnt <= 0) return s;
                    const r = resolveRoleRateFromRules(activeRules, def.key, {
                      curriculumType: slot.curriculum || curriculumType,
                      programLevel: slot.level || programLevel,
                      examHours: slot.hours || examHours,
                      creditTier,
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
                      className="rounded-xl border border-purple-200 bg-white p-4 dark:border-purple-900/50 dark:bg-gray-900"
                    >
                      <div className="flex items-center justify-between gap-2 text-sm font-bold text-gray-800 dark:text-gray-200">
                        <span className="truncate">{def.label}</span>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-purple-700 dark:text-purple-300">
                            ₹ {roleSubtotal.toLocaleString()}
                          </span>
                          {!isApproved && (
                            <button
                              type="button"
                              onClick={() =>
                                updateRoleSlots([
                                  ...slots,
                                  {
                                    curriculum: curriculumType,
                                    level: programLevel,
                                    hours: examHours,
                                    count: 0,
                                  },
                                ])
                              }
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-purple-300 bg-purple-50 px-2.5 text-xs font-bold text-purple-700 hover:bg-purple-100 cursor-pointer"
                            >
                              <Plus className="size-3.5" /> Add Slot
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 space-y-2.5">
                        {slots.map((slot, idx) => {
                          const slotRate = resolveRoleRateFromRules(activeRules, def.key, {
                            curriculumType: slot.curriculum || claim.curriculumType || "Non-NEP",
                            programLevel: slot.level || claim.programLevel || "UG",
                            examHours: slot.hours || claim.examHours || "3h",
                            creditTier: claim.creditTier || "over2",
                            isExternal,
                          });
                          return (
                            <div key={idx} className="flex flex-wrap items-center gap-2">
                              <select
                                disabled={isApproved}
                                value={slot.curriculum || claim.curriculumType || "Non-NEP"}
                                onChange={(e) => {
                                  const nextCurr = e.target.value as CurriculumType;
                                  updateRoleSlots(
                                    slots.map((s, i) => (i === idx ? { ...s, curriculum: nextCurr } : s))
                                  );
                                }}
                                className="h-9 rounded-lg border border-indigo-200 bg-white px-2.5 text-xs font-bold text-indigo-700 disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-indigo-300"
                              >
                                {curriculumOptions.map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                              <select
                                disabled={isApproved}
                                value={slot.level || "UG"}
                                onChange={(e) => {
                                  const nextLvl = e.target.value as ProgramLevel;
                                  updateRoleSlots(
                                    slots.map((s, i) => (i === idx ? { ...s, level: nextLvl } : s))
                                  );
                                }}
                                className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs font-bold text-gray-700 disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-800"
                              >
                                {levelOptions.map((l) => (
                                  <option key={l} value={l}>{l}</option>
                                ))}
                              </select>
                              <select
                                disabled={isApproved}
                                value={slot.hours || "3h"}
                                onChange={(e) => {
                                  const nextHrs = e.target.value as ExamHours;
                                  updateRoleSlots(
                                    slots.map((s, i) => (i === idx ? { ...s, hours: nextHrs } : s))
                                  );
                                }}
                                className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs font-bold text-purple-700 disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-800"
                              >
                                {hourOptions.map((h) => (
                                  <option key={h.id} value={h.id}>{h.label}</option>
                                ))}
                              </select>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={slot.count}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  updateRoleSlots(
                                    slots.map((s, i) => (i === idx ? { ...s, count: val } : s))
                                  );
                                }}
                                className="h-9 min-w-[64px] flex-1 rounded-lg border border-gray-300 px-3 text-sm font-bold disabled:bg-gray-100 dark:border-gray-700 dark:bg-gray-800"
                              />
                              <span className="text-xs font-semibold text-gray-500">
                                @₹{slotRate}/{def.unit}
                              </span>
                              {!isApproved && slots.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRoleSlots(slots.filter((_, i) => i !== idx))
                                  }
                                  className="rounded p-1 text-red-500 hover:bg-red-50"
                                  title="Remove slot"
                                >
                                  <Trash2 className="size-3" />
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

          {/* SECTION 2: PAPERS & ASSESSMENTS */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-gray-800/40">
            {showEvaluationSection && (
              <>
                <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <FileCheck className="size-4 text-blue-600 dark:text-blue-400" />
                  <span>{isModerator ? "2. Moderation of Papers" : "2. Theory Papers, Practical & Term Work"}</span>
                </h3>

                {/* Multi-Subject Repeater in Review Modal */}
                <div className="mt-3 rounded-lg border border-indigo-100 bg-white p-3 dark:border-indigo-900/40 dark:bg-gray-900/60 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                      {isModerator ? "Moderated Subjects (Add / Edit rows):" : "Evaluated Theory Subjects:"}
                    </span>
                    {!isApproved && (
                      <button
                        type="button"
                        onClick={handleAddPaperItem}
                        className="inline-flex items-center gap-1 rounded bg-indigo-50 border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 transition"
                      >
                        <Plus className="size-3" />
                        <span>Add Subject</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {paperItems.map((item, index) => {
                      if (isModerator) {
                        const itemRate = item.rate !== undefined && item.rate > 0 ? item.rate : Number(paperRate) || 20;
                        return (
                          <div
                            key={item.id || index}
                            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-md border border-gray-200 bg-gray-50/50 dark:border-gray-700/60 dark:bg-gray-800/40"
                          >
                            <div className="flex-1 min-w-[140px]">
                              <label className="block text-[10px] font-semibold text-gray-700 dark:text-gray-300">
                                Subject #{index + 1} <span className="text-red-500 font-bold">*</span>:
                              </label>
                              <input
                                type="text"
                                disabled={isApproved}
                                value={item.subject}
                                onChange={(e) => handleUpdatePaperItem(index, { subject: e.target.value })}
                                placeholder="e.g. Pharmaceutics-I (Required) *"
                                className={`mt-0.5 w-full rounded border px-2 py-1 text-xs font-medium disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:bg-gray-800 dark:text-white dark:disabled:bg-gray-800/80 transition-colors ${!item.subject.trim() && ((item.count || 0) > 0 || paperItems.length > 1)
                                    ? "border-red-400 bg-red-50/40 text-red-900 placeholder:text-red-400 dark:border-red-500 dark:bg-red-950/30"
                                    : "border-gray-300 bg-white dark:border-gray-600"
                                  }`}
                              />
                            </div>

                            <div className="w-full sm:w-24">
                              <label className="block text-[10px] font-semibold text-gray-500">
                                Semester:
                              </label>
                              <select
                                disabled={isApproved}
                                value={item.semester || "Sem-3"}
                                onChange={(e) => handleUpdatePaperItem(index, { semester: e.target.value })}
                                className="mt-0.5 w-full rounded border border-gray-300 bg-white px-1.5 py-1 text-xs font-medium disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:disabled:bg-gray-800/80"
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

                            <div className="w-full sm:w-24">
                              <label className="block text-[10px] font-semibold text-gray-500">
                                Curriculum:
                              </label>
                              <select
                                disabled={isApproved}
                                value={(item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP"}
                                onChange={(e) => {
                                  const newCurr = e.target.value as CurriculumType;
                                  const curLvl = (item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG";
                                  const curHrs = (item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h";
                                  const r = resolveSubjectRowRates(curLvl, curHrs, true, newCurr);
                                  handleUpdatePaperItem(index, { curriculumType: newCurr, ...r });
                                }}
                                className="mt-0.5 w-full rounded border border-indigo-200 bg-white px-1.5 py-1 text-xs font-bold text-indigo-700 disabled:bg-gray-100 disabled:text-gray-500 dark:border-gray-600 dark:bg-gray-800 dark:text-indigo-300"
                              >
                                {curriculumOptions.map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                            </div>

                            <div className="w-full sm:w-20">
                              <label className="block text-[10px] font-semibold text-gray-500">
                                Level:
                              </label>
                              <select
                                disabled={isApproved}
                                value={(item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG"}
                                onChange={(e) => {
                                  const newLvl = e.target.value as ProgramLevel;
                                  const curHrs = (item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h";
                                  const curCurr = (item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP";
                                  const r = resolveSubjectRowRates(newLvl, curHrs, true, curCurr);
                                  handleUpdatePaperItem(index, { programLevel: newLvl, ...r });
                                }}
                                className="mt-0.5 w-full rounded border border-gray-300 bg-white px-1.5 py-1 text-xs font-bold disabled:bg-gray-100 disabled:text-gray-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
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
                                disabled={isApproved}
                                value={(item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h"}
                                onChange={(e) => {
                                  const newHrs = e.target.value as ExamHours;
                                  const curLvl = (item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG";
                                  const curCurr = (item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP";
                                  const r = resolveSubjectRowRates(curLvl, newHrs, true, curCurr);
                                  handleUpdatePaperItem(index, { examHours: newHrs, ...r });
                                }}
                                className="mt-0.5 w-full rounded border border-emerald-300 bg-white px-1.5 py-1 text-xs font-bold text-emerald-700 disabled:bg-gray-100 disabled:text-gray-500 dark:border-emerald-700 dark:bg-gray-800 dark:text-emerald-300"
                              >
                                {hourOptions.map((h) => (
                                  <option key={h.id} value={h.id}>{h.label}</option>
                                ))}
                              </select>
                            </div>

                            <div className="w-full sm:w-28">
                              <label className="block text-[10px] font-semibold text-gray-500">
                                Papers Count:
                              </label>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={item.count || ""}
                                onChange={(e) =>
                                  handleUpdatePaperItem(index, {
                                    count: Math.max(0, parseInt(e.target.value) || 0),
                                  })
                                }
                                placeholder="0"
                                className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-gray-900 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:disabled:bg-gray-800/80"
                              />
                            </div>

                            <div className="w-full sm:w-24">
                              <label className="block text-[10px] font-semibold text-gray-500">
                                Rate (₹):
                              </label>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={item.rate || itemRate}
                                onChange={(e) =>
                                  handleUpdatePaperItem(index, {
                                    rate: Math.max(0, parseInt(e.target.value) || 0),
                                  })
                                }
                                className="mt-0.5 w-full rounded border border-gray-300 bg-white px-2 py-1 text-xs font-medium disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:disabled:bg-gray-800/80"
                              />
                            </div>

                            <div className="w-full sm:w-24 text-right self-center">
                              <span className="block text-[9px] text-gray-500 uppercase">Subtotal</span>
                              <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                                ₹ {((item.count || 0) * (item.rate || itemRate)).toLocaleString()}
                              </span>
                            </div>

                            {!isApproved && (
                              <div className="self-center pt-1 sm:pt-3">
                                <button
                                  type="button"
                                  onClick={() => handleRemovePaperItem(index)}
                                  title="Remove subject"
                                  className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded dark:hover:bg-red-950/40 transition"
                                  disabled={paperItems.length <= 1 && !item.subject && !item.count}
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      }

                      // Internal Staff Multi-Component Row
                      const thRate = item.theoryRate || item.rate || Number(paperRate) || 16;
                      const tRate = item.twRate || Number(twRate) || 6;
                      const prRate = item.practicalRate || Number(practicalRate) || item.owpRate || Number(owpRate) || 10;
                      const orRate = item.oralRate || Number(oralRate) || Number(owpRate) || 10;
                      const projOrRate = item.projectOralRate || Number(projectOralRate) || 25;
                      const mRate = item.meRate || Number(meRate) || 100;
                      const ttR = item.ttRate || Number(ttRate) || 4;

                      const thCount = item.theoryCount !== undefined ? item.theoryCount : (item.count || 0);
                      const tCount = Number(item.twCount) || 0;
                      const prCount = item.practicalCount !== undefined ? item.practicalCount : (item.owpCount || 0);
                      const orCount = Number(item.oralCount) || 0;
                      const projOrCount = Number(item.projectOralCount) || 0;
                      const mCount = Number(item.meCount) || 0;
                      const ttC = item.ttCount || 0;
                      const rowTotal = (thCount * thRate) + (tCount * tRate) + (prCount * prRate) + (orCount * orRate) + (projOrCount * projOrRate) + (mCount * mRate) + (ttC * ttR);

                      return (
                        <div
                          key={item.id || index}
                          className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 dark:border-gray-700/60 dark:bg-gray-800/40 space-y-2"
                        >
                          {/* Subject Name, Semester & Total */}
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 border-b border-gray-200 pb-2 dark:border-gray-700">
                            <div className="flex items-center gap-2 flex-1">
                              <span className="flex size-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                                {index + 1}
                              </span>
                              <input
                                type="text"
                                disabled={isApproved}
                                value={item.subject}
                                onChange={(e) => handleUpdatePaperItem(index, { subject: e.target.value })}
                                placeholder="Subject Name (Required) *"
                                className={`flex-1 rounded border px-2.5 py-1 text-xs font-semibold disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:bg-gray-800 dark:text-white dark:disabled:bg-gray-800/80 transition-colors ${!item.subject.trim() && (rowTotal > 0 || paperItems.length > 1)
                                    ? "border-red-400 bg-red-50/40 text-red-900 placeholder:text-red-400 dark:border-red-500 dark:bg-red-950/30"
                                    : "border-gray-300 bg-white dark:border-gray-600"
                                  }`}
                              />
                              <select
                                disabled={isApproved}
                                value={item.semester || "Sem-3"}
                                onChange={(e) => handleUpdatePaperItem(index, { semester: e.target.value })}
                                className="w-24 rounded border border-gray-300 bg-white px-2 py-1 text-xs font-medium disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:disabled:bg-gray-800/80"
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
                                disabled={isApproved}
                                value={(item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP"}
                                onChange={(e) => {
                                  const newCurr = e.target.value as CurriculumType;
                                  const curLvl = (item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG";
                                  const curHrs = (item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h";
                                  const r = resolveSubjectRowRates(curLvl, curHrs, false, newCurr);
                                  handleUpdatePaperItem(index, { curriculumType: newCurr, ...r });
                                }}
                                className="w-24 rounded border border-indigo-200 bg-white px-2 py-1 text-xs font-bold text-indigo-700 disabled:bg-gray-100 disabled:text-gray-500 dark:border-gray-600 dark:bg-gray-800 dark:text-indigo-300"
                                title="Curriculum for this subject"
                              >
                                {curriculumOptions.map((c) => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                              <select
                                disabled={isApproved}
                                value={(item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG"}
                                onChange={(e) => {
                                  const newLvl = e.target.value as ProgramLevel;
                                  const curHrs = (item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h";
                                  const curCurr = (item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP";
                                  const r = resolveSubjectRowRates(newLvl, curHrs, false, curCurr);
                                  handleUpdatePaperItem(index, { programLevel: newLvl, ...r });
                                }}
                                className="w-20 rounded border border-gray-300 bg-white px-2 py-1 text-xs font-bold text-gray-700 disabled:bg-gray-100 disabled:text-gray-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                                title="Exam Level for this subject"
                              >
                                {levelOptions.map((l) => (
                                  <option key={l} value={l}>{l}</option>
                                ))}
                              </select>
                              <select
                                disabled={isApproved}
                                value={(item.examHours as ExamHours) || (claim.examHours as ExamHours) || "3h"}
                                onChange={(e) => {
                                  const newHrs = e.target.value as ExamHours;
                                  const curLvl = (item.programLevel as ProgramLevel) || (claim.programLevel as ProgramLevel) || "UG";
                                  const curCurr = (item.curriculumType as CurriculumType) || (claim.curriculumType as CurriculumType) || "Non-NEP";
                                  const r = resolveSubjectRowRates(curLvl, newHrs, false, curCurr);
                                  handleUpdatePaperItem(index, { examHours: newHrs, ...r });
                                }}
                                className="w-22 rounded border border-emerald-300 bg-white px-2 py-1 text-xs font-bold text-emerald-700 disabled:bg-gray-100 disabled:text-gray-500 dark:border-emerald-700 dark:bg-gray-800 dark:text-emerald-300"
                                title="Exam Duration for this subject"
                              >
                                {hourOptions.map((h) => (
                                  <option key={h.id} value={h.id}>{h.label}</option>
                                ))}
                              </select>
                            </div>

                            <div className="flex items-center gap-3 self-end sm:self-center">
                              <div className="text-right">
                                <span className="text-[9px] text-gray-500 uppercase block leading-none">Subtotal</span>
                                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400">
                                  ₹ {rowTotal.toLocaleString()}
                                </span>
                              </div>
                              {!isApproved && (
                                <button
                                  type="button"
                                  onClick={() => handleRemovePaperItem(index)}
                                  title="Remove this subject"
                                  className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded dark:hover:bg-red-950/40 transition"
                                  disabled={paperItems.length <= 1 && !item.subject && !thCount && !tCount && !prCount && !orCount && !projOrCount && !mCount}
                                >
                                  <Trash2 className="size-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* 7 Work Fields: Theory, TW, Practical, Oral, Project Oral, M.E. Remun, TT */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 text-xs">
                            {/* Theory */}
                            <div className="rounded-lg border border-blue-200 bg-white p-2.5 dark:border-blue-900/50 dark:bg-gray-800 flex flex-col justify-between">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-blue-900 dark:text-blue-300">
                                <span className="whitespace-nowrap">Theory Books</span>
                                <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap">@ ₹{thRate}</span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={thCount || ""}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  handleUpdatePaperItem(index, { theoryCount: val, count: val });
                                }}
                                placeholder="0"
                                className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:disabled:bg-gray-800/80 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            {/* Term Work (TW) */}
                            <div className="rounded-lg border border-amber-200 bg-white p-2.5 dark:border-amber-900/50 dark:bg-gray-800 flex flex-col justify-between">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-amber-900 dark:text-amber-300">
                                <span className="whitespace-nowrap">Term Work (TW)</span>
                                <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">@ ₹{tRate}</span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={tCount || ""}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  handleUpdatePaperItem(index, { twCount: val });
                                }}
                                placeholder="0"
                                className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:disabled:bg-gray-800/80 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            {/* Practical Exam */}
                            <div className="rounded-lg border border-emerald-200 bg-white p-2.5 dark:border-emerald-900/50 dark:bg-gray-800 flex flex-col justify-between">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                                <span className="whitespace-nowrap">Practical Exam</span>
                                <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">@ ₹{prRate}</span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={prCount || ""}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  handleUpdatePaperItem(index, { practicalCount: val, owpCount: val });
                                }}
                                placeholder="0"
                                className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:disabled:bg-gray-800/80 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            {/* Oral Exam */}
                            <div className="rounded-lg border border-teal-200 bg-white p-2.5 dark:border-teal-900/50 dark:bg-gray-800 flex flex-col justify-between">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-teal-900 dark:text-teal-300">
                                <span className="whitespace-nowrap">Oral Exam</span>
                                <span className="text-[10px] font-medium text-teal-600 dark:text-teal-400 whitespace-nowrap">@ ₹{orRate}</span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={orCount || ""}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  handleUpdatePaperItem(index, { oralCount: val });
                                }}
                                placeholder="0"
                                className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:disabled:bg-gray-800/80 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            {/* Project Oral */}
                            <div className="rounded-lg border border-rose-200 bg-white p-2.5 dark:border-rose-900/50 dark:bg-gray-800 flex flex-col justify-between">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-rose-900 dark:text-rose-300">
                                <span className="whitespace-nowrap">Project Oral</span>
                                <span className="text-[10px] font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap">@ ₹{projOrRate}</span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={projOrCount || ""}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  handleUpdatePaperItem(index, { projectOralCount: val });
                                }}
                                placeholder="0"
                                className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:disabled:bg-gray-800/80 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            {/* Remuneration for M.E. */}
                            <div className="rounded-lg border border-fuchsia-200 bg-white p-2.5 dark:border-fuchsia-900/50 dark:bg-gray-800 flex flex-col justify-between">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-fuchsia-900 dark:text-fuchsia-300">
                                <span className="whitespace-nowrap">Remun for M.E.</span>
                                <span className="text-[10px] font-medium text-fuchsia-600 dark:text-fuchsia-400 whitespace-nowrap">@ ₹{mRate}</span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={mCount || ""}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  handleUpdatePaperItem(index, { meCount: val });
                                }}
                                placeholder="0"
                                className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:disabled:bg-gray-800/80 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>

                            {/* Term Test (IA) */}
                            <div className="rounded-lg border border-purple-200 bg-white p-2.5 dark:border-purple-900/50 dark:bg-gray-800 flex flex-col justify-between">
                              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-purple-900 dark:text-purple-300">
                                <span className="whitespace-nowrap">Term Test (IA)</span>
                                <span className="text-[10px] font-medium text-purple-600 dark:text-purple-400 whitespace-nowrap">@ ₹{ttR}</span>
                              </div>
                              <input
                                type="number"
                                min="0"
                                disabled={isApproved}
                                value={ttC || ""}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  handleUpdatePaperItem(index, { ttCount: val });
                                }}
                                placeholder="0"
                                className="mt-1.5 w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 shadow-sm outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-600 dark:bg-gray-900 dark:text-white dark:disabled:bg-gray-800/80 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary */}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-1.5 text-[11px] text-indigo-900 dark:text-indigo-200 border border-indigo-100 dark:border-indigo-900/40">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      <span>Subjects: <b>{paperItems.filter((i) => i.subject || i.count > 0 || i.theoryCount || i.twCount || i.practicalCount || i.oralCount || i.projectOralCount || i.meCount).length || 1}</b></span>
                      <span>• Theory: <b>{totalPaperCount}</b></span>
                      {!isModerator && (
                        <>
                          <span>• TW: <b>{totalTwCount}</b></span>
                          <span>• Practical: <b>{totalPracticalCount}</b></span>
                          <span>• Oral: <b>{totalOralCount}</b></span>
                          {totalProjectOralCount > 0 && <span>• Proj Oral: <b>{totalProjectOralCount}</b></span>}
                          {totalMeCount > 0 && <span>• M.E.: <b>{totalMeCount}</b></span>}
                          {totalTtCount > 0 && <span>• Test: <b>{totalTtCount}</b></span>}
                        </>
                      )}
                    </div>
                    <span className="font-bold text-indigo-700 dark:text-indigo-300 text-xs">
                      Evaluation Total: ₹ {totalSubjectsAmount.toLocaleString()}
                    </span>
                  </div>
                </div>
              </>
            )}

            {/* Other Sanctioned Expenses */}
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400">
                  Other Expenses (₹):
                </label>
                <input
                  type="number"
                  min="0"
                  disabled={isApproved}
                  value={otherAmount}
                  onChange={(e) => setOtherAmount(Math.max(0, parseInt(e.target.value) || 0))}
                  className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-semibold disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400">
                  Expense Description:
                </label>
                <input
                  type="text"
                  disabled={isApproved}
                  value={otherDescription}
                  onChange={(e) => setOtherDescription(e.target.value)}
                  placeholder="Sanctioned conveyance, refreshments, etc."
                  className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: BANK ACCOUNT VERIFICATION */}
          <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-5 dark:border-gray-800 dark:bg-gray-800/40">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Building2 className="size-4 text-purple-600 dark:text-purple-400" />
              <span>3. Staff Bank Account Details</span>
            </h3>

            <div className="mt-3.5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400">
                  Bank Account Number:
                </label>
                <input
                  type="text"
                  disabled={isApproved}
                  value={bankAccNo}
                  onChange={(e) => setBankAccNo(e.target.value)}
                  placeholder="Account Number"
                  className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-mono font-semibold disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400">
                  Bank Name & Branch:
                </label>
                <input
                  type="text"
                  disabled={isApproved}
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Bank Name"
                  className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400">
                  IFSC Code:
                </label>
                <input
                  type="text"
                  disabled={isApproved}
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value)}
                  placeholder="IFSC Code"
                  className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-mono disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
                />
              </div>
            </div>
          </div>

          {/* SECTION 5: ADMIN REMARKS */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300">
              Admin Remarks / Office Audit Notes:
            </label>
            <input
              type="text"
              disabled={isApproved}
              value={adminRemarks}
              onChange={(e) => setAdminRemarks(e.target.value)}
              placeholder="e.g. Verified with Exam Attendance Register. Duties approved."
              className="mt-1.5 h-10 w-full rounded-lg border border-gray-300 bg-white px-3.5 text-sm outline-none focus:border-indigo-500 disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed dark:border-gray-700 dark:bg-gray-800 dark:disabled:bg-gray-800/80"
            />
          </div>

        </div>

        {/* Pinned Modal Footer with Total Summary & Action Buttons */}
        <div className="flex flex-col gap-3 border-t border-gray-200 bg-gray-50/80 px-6 py-4 dark:border-gray-800 dark:bg-gray-850 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-xl border border-indigo-100 bg-white px-4 py-2 shadow-xs dark:border-indigo-900/40 dark:bg-gray-800">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                Total Sanctioned
              </span>
              <div className="text-xl font-black text-indigo-950 dark:text-white leading-tight">
                ₹ {calculatedTotal.toLocaleString()}
              </div>
              <div className="text-xs italic text-indigo-600 dark:text-indigo-400 max-w-sm truncate">{words}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isApproved ? (
              <>
                <div className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-100/80 px-3.5 text-xs font-bold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Lock className="size-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Approved (Bill: {claim.savedBillNo || "Generated"})</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewPdf(claim);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-indigo-700 cursor-pointer"
                >
                  <Eye className="size-4" />
                  <span>View Official Bill</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-4 text-sm font-semibold text-indigo-700 shadow-xs transition hover:bg-indigo-50 dark:border-indigo-800 dark:bg-gray-800 dark:text-indigo-300 cursor-pointer"
                  title="Save edits directly to claim record"
                >
                  <Save className="size-4" />
                  <span>{isManualEntry ? "Save Claim as Submitted" : "Save Changes"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleApproveClick}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 cursor-pointer"
                  title="Approve remuneration claim and generate official bill"
                >
                  <CheckCircle2 className="size-4" />
                  <span>Approve & Generate Bill</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

