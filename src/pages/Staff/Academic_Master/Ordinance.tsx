import { useState, useEffect, useMemo } from "react";
import ComponentCard from "../../../components/common/ComponentCard";
import Select from "../../../components/form/Select";
import Button from "../../../components/ui/button/Button";
import { Plus, Pencil, Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { Modal } from "../../../components/ui/modal";
import Input from "../../../components/form/input/InputField";
import DataTable from "../../../components/ui/table/DataTable";
import Swal from "sweetalert2";
import {
  OrdinanceService,
  PatternData,
  RuleSetData,
  Rule,
  GradeMaster,
  GradeThreshold,
  FactDetail,
  ActionDetail,
} from "../../../services/OrdinanceService";
import { invalidateBootstrap } from "../../../data";
import Alert from "../../../components/ui/alert/Alert";
import Switch from "../../../components/form/switch/Switch";
import RuleList from "./ordinance/RuleList";
import RuleEditor from "./ordinance/RuleEditor";
import RuleTemplatesDialog from "./ordinance/RuleTemplatesDialog";
import TestOnStudentPanel from "./ordinance/TestOnStudentPanel";
import { ActionButton, FieldSelect } from "./ordinance/ui";
import {
  OPERATOR_WORDS,
  cloneRuleForEdit,
  newRule,
  nameCharsProblem,
  validateRule,
} from "./ordinance/ruleHelpers";
import type { Option, RuleErrors } from "./ordinance/ruleHelpers";

type AlertInfo = {
  variant: "success" | "warning" | "error";
  title: string;
  message: string;
};

/** Rule scopes as the exam office says them; the stored value stays the engine key. */
const SCOPE_WORDS: Record<string, string> = {
  FailingSubjects: "Failing heads/subjects",
  FailingHeads: "Failing heads/subjects",
  AllSubjects: "Every subject",
  All: "Every subject",
  PassingSubjects: "Passed subjects",
  AbsentSubjects: "Absent subjects",
  NotAttempted: "Subjects not attempted",
  Subject: "Re-sat subjects",
};

const GRADE_PRESETS = [
  { value: "10pt_cbgs", label: "10-Point Scale (CBGS)" },
  { value: "7pt", label: "7-Point Scale" },
  { value: "10pt_revised", label: "10-Point Scale (Revised)" },
];

export default function Ordinance() {
  // Page-level state
  const [metadataFacts, setMetadataFacts] = useState<Option[]>([]);
  const [metadataActions, setMetadataActions] = useState<Option[]>([]);
  const [metadataOperators, setMetadataOperators] = useState<Option[]>([]);
  const [factDetails, setFactDetails] = useState<FactDetail[]>([]);
  const [actionDetails, setActionDetails] = useState<ActionDetail[]>([]);
  const [metadataScopes, setMetadataScopes] = useState<string[]>([]);
  const [metadataHeadTypes, setMetadataHeadTypes] = useState<string[]>([]);

  const [patterns, setPatterns] = useState<PatternData[]>([]);
  const [patternOptions, setPatternOptions] = useState<Option[]>([]);
  const [pattern, setPattern] = useState("");
  const [ruleSets, setRuleSets] = useState<RuleSetData[]>([]);
  const [ruleSetOptions, setRuleSetOptions] = useState<Option[]>([]);
  const [ruleSet, setRuleSet] = useState("");

  // Grade System State
  const [gradeMasterOptions, setGradeMasterOptions] = useState<Option[]>([]);
  const [selectedGradeMaster, setSelectedGradeMaster] = useState<string>("");
  const [isLinkingGrade, setIsLinkingGrade] = useState(false);

  // Grade Modal State
  const [isGradeModalOpen, setIsGradeModalOpen] = useState(false);
  const [currentGradeMaster, setCurrentGradeMaster] = useState<GradeMaster>({
    name: "",
    description: "",
    thresholds: [],
  });
  const [isGradeSubmitting, setIsGradeSubmitting] = useState(false);
  const [gradeModalAlert, setGradeModalAlert] = useState<AlertInfo | null>(null);

  // Rule State
  const [rules, setRules] = useState<Rule[]>([]);
  const [ruleViewMode, setRuleViewMode] = useState<"list" | "form">("list");
  const [currentRule, setCurrentRule] = useState<Rule>(newRule("", 1));
  const [savedRuleJson, setSavedRuleJson] = useState("");
  const [ruleErrors, setRuleErrors] = useState<RuleErrors | null>(null);
  const [ruleAlert, setRuleAlert] = useState<AlertInfo | null>(null);
  const [isRuleSubmitting, setIsRuleSubmitting] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isTestOpen, setIsTestOpen] = useState(true);
  const [patternFieldError, setPatternFieldError] = useState<string | null>(null);
  const [ruleSetFieldError, setRuleSetFieldError] = useState<string | null>(null);


  const [loading, setLoading] = useState(false);
  const [pageAlert, setPageAlert] = useState<AlertInfo | null>(null);

  // Pattern Modal State
  const [isPatternModalOpen, setIsPatternModalOpen] = useState(false);
  const [isEditingPattern, setIsEditingPattern] = useState(false);
  const [editingPatternId, setEditingPatternId] = useState<string | null>(null);
  const [patternName, setPatternName] = useState("");
  const [patternDescription, setPatternDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [patternModalAlert, setPatternModalAlert] = useState<AlertInfo | null>(
    null,
  );

  // RuleSet Modal State
  const [isRuleSetModalOpen, setIsRuleSetModalOpen] = useState(false);
  const [isEditingRuleSet, setIsEditingRuleSet] = useState(false);
  const [editingRuleSetId, setEditingRuleSetId] = useState<string | null>(null);
  const [ruleSetName, setRuleSetName] = useState("");
  const [ruleSetExamType, setRuleSetExamType] = useState("");
  const [isRuleSetActive, setIsRuleSetActive] = useState(false);
  const [ruleSetModalAlert, setRuleSetModalAlert] = useState<AlertInfo | null>(
    null,
  );

  const EXAM_TYPES = [
    { value: "Regular", label: "Regular" },
    { value: "KT", label: "KT / ATKT" },
    { value: "REEXAM", label: "Re-Exam" },
    // Revaluation exams inherit their parent's ExamType, so a rule set opts in to governing
    // them by carrying this value instead.
    { value: "REVAL", label: "Revaluation" },
  ];

  const filters = useMemo(() => ({}), []);

  // The AllowExamAssignment action drives ATKT/Revaluation assignment, not result processing, so
  // it is only meaningful on a KT, Re-Exam or Revaluation rule set. Hide it from the action dropdown for
  // every other exam type (e.g. Regular).
  const availableActions = useMemo(() => {
    const activeExamType = ruleSets.find((rs) => rs.ruleSetId === ruleSet)?.examType || "";
    // Exam type labels vary ("KT", "A.T.K.T", "ATKT", "Revaluation"), so normalise before matching.
    const normalisedExamType = activeExamType.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const allowsAssignment = ["KT", "ATKT", "REEXAM", "REVAL", "REVALUATION"].includes(normalisedExamType);
    return allowsAssignment
      ? metadataActions
      : metadataActions.filter((a) => a.value !== "AllowExamAssignment");
  }, [metadataActions, ruleSets, ruleSet]);

  // Target multiselect options: fixed subject scopes (in exam-office words) + this college's configured head labels.
  const targetBaseOptions = useMemo(
    () => [
      ...metadataScopes.map((s) => ({ value: s, text: SCOPE_WORDS[s] ?? s })),
      ...metadataHeadTypes.map((h) => ({ value: h, text: `Head: ${h}` })),
    ],
    [metadataScopes, metadataHeadTypes]
  );

  // --- Effects ---
  useEffect(() => {
    if (pageAlert) {
      // Errors and warnings stay until dismissed; only success messages fade.
      if (pageAlert.variant !== "success") return;
      const timer = setTimeout(() => setPageAlert(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [pageAlert]);
  useEffect(() => {
    if (patternModalAlert) {
      if (patternModalAlert.variant !== "success") return;
      const timer = setTimeout(() => setPatternModalAlert(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [patternModalAlert]);
  useEffect(() => {
    if (ruleSetModalAlert) {
      if (ruleSetModalAlert.variant !== "success") return;
      const timer = setTimeout(() => setRuleSetModalAlert(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [ruleSetModalAlert]);

  const fetchMetadata = async () => {
    try {
      const data = await OrdinanceService.getEngineMetadata();
      const fd = data.factDetails ?? [];
      const ad = data.actionDetails ?? [];
      setFactDetails(fd);
      setActionDetails(ad);
      setMetadataFacts(
        data.facts.map((f: string) => ({ value: f, label: fd.find((d) => d.name === f)?.label || f })),
      );
      setMetadataActions(
        data.actions.map((a: string) => ({ value: a, label: ad.find((d) => d.name === a)?.label || a })),
      );
      setMetadataOperators(data.operators.map((o: string) => ({ value: o, label: OPERATOR_WORDS[o] ?? o })));
      setMetadataScopes(data.subjectScopes ?? []);
      setMetadataHeadTypes(data.headTypes ?? []);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchPatterns();
    fetchGradeMasters();
    fetchMetadata();
  }, []);

  useEffect(() => {
    if (pattern) {
      fetchRuleSets(pattern);
    } else {
      setRuleSets([]);
      setRuleSetOptions([]);
      setRuleSet("");
    }
  }, [pattern]);

  // Sync the selected grade master when a ruleset is selected
  useEffect(() => {
    if (ruleSet) {
      const selectedRs = ruleSets.find((rs) => rs.ruleSetId === ruleSet);
      setSelectedGradeMaster(selectedRs?.gradeMasterId || "");
      fetchRules(ruleSet);
    } else {
      setSelectedGradeMaster("");
      setRules([]);
      setRuleViewMode("list");
    }
  }, [ruleSet, ruleSets]);

  // --- Grade Master Functions ---
  const fetchGradeMasters = async () => {
    try {
      const data = await OrdinanceService.getGradeMasters();
      setGradeMasterOptions(
        data.map((g) => ({ value: g.gradeMasterId || "", label: g.name }))
      );
    } catch (error) {
      console.error("Failed to fetch Grade Masters", error);
    }
  };

  const handleLinkGradeMaster = async () => {
    if (!ruleSet) return;
    setIsLinkingGrade(true);
    try {
      const currentRs = ruleSets.find((rs) => rs.ruleSetId === ruleSet);
      if (currentRs) {
        const payload = { ...currentRs, gradeMasterId: selectedGradeMaster };
        const response = await OrdinanceService.updateRuleSet(payload);
        if (response.success) {
          setPageAlert({
            variant: "success",
            title: "Linked!",
            message: "Grading System linked to RuleSet successfully.",
          });
          fetchRuleSets(pattern); // Refresh
        } else {
          setPageAlert({
            variant: "error",
            title: "Error",
            message: response.message || "Failed to link Grading System.",
          });
        }
      }
    } catch (error) {
      const apiMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setPageAlert({ variant: "error", title: "Error", message: apiMessage || "Unexpected error linking Grade Master." });
    } finally {
      setIsLinkingGrade(false);
    }
  };

  const openGradeModalForNew = () => {
    setCurrentGradeMaster({
      name: "",
      description: "",
      thresholds: [
        { grade: "", gradePoint: 0, minPercentage: 0, maxPercentage: 0, performanceRemark: "" },
      ],
    });
    setGradeModalAlert(null);
    setIsGradeModalOpen(true);
  };

  const handleSaveGradeMaster = async () => {
    if (!currentGradeMaster.name.trim()) {
      setGradeModalAlert({ variant: "warning", title: "Validation Error", message: "System Name is required." });
      return;
    }

    if (currentGradeMaster.thresholds.length === 0) {
      setGradeModalAlert({ variant: "warning", title: "Validation Error", message: "At least one threshold row is required." });
      return;
    }

    // Validate each threshold row
    for (let i = 0; i < currentGradeMaster.thresholds.length; i++) {
      const t = currentGradeMaster.thresholds[i];
      const rowNum = i + 1;

      if (!t.grade.trim()) {
        setGradeModalAlert({ variant: "warning", title: "Row " + rowNum, message: "Grade code is required." });
        return;
      }
      if (t.gradePoint < 0 || t.gradePoint > 10) {
        setGradeModalAlert({ variant: "warning", title: "Row " + rowNum, message: "Grade Point must be between 0 and 10." });
        return;
      }
      if (t.minPercentage < 0 || t.minPercentage > 100 || t.maxPercentage < 0 || t.maxPercentage > 100) {
        setGradeModalAlert({ variant: "warning", title: "Row " + rowNum, message: "Percentages must be between 0 and 100." });
        return;
      }
      if (t.minPercentage > t.maxPercentage) {
        setGradeModalAlert({ variant: "warning", title: "Row " + rowNum, message: "Min % cannot be greater than Max %." });
        return;
      }
      if (!t.performanceRemark.trim()) {
        setGradeModalAlert({ variant: "warning", title: "Row " + rowNum, message: "Performance remark is required." });
        return;
      }
    }

    setIsGradeSubmitting(true);
    try {
      const response = await OrdinanceService.saveGradeMaster(currentGradeMaster);
      if (response.success) {
        setGradeModalAlert({ variant: "success", title: "Success", message: "Grading System created." });
        invalidateBootstrap(); // grade scales are part of the shared lookup
        await fetchGradeMasters();
        setTimeout(() => setIsGradeModalOpen(false), 1000);
      } else {
        setGradeModalAlert({ variant: "error", title: "Error", message: response.message });
      }
    } catch (error) {
      const apiMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setGradeModalAlert({ variant: "error", title: "Error", message: apiMessage || "Unexpected error occurred." });
    } finally {
      setIsGradeSubmitting(false);
    }
  };

  const addThreshold = () => {
    setCurrentGradeMaster((prev) => ({
      ...prev,
      thresholds: [
        ...prev.thresholds,
        { grade: "", gradePoint: 0, minPercentage: 0, maxPercentage: 0, performanceRemark: "" },
      ],
    }));
  };

  const removeThreshold = (index: number) => {
    setCurrentGradeMaster((prev) => ({
      ...prev,
      thresholds: prev.thresholds.filter((_, i) => i !== index),
    }));
  };

  const updateThreshold = (index: number, field: keyof GradeThreshold, value: string | number) => {
    setCurrentGradeMaster((prev) => {
      const newThresholds = [...prev.thresholds];
      newThresholds[index] = { ...newThresholds[index], [field]: value };
      return { ...prev, thresholds: newThresholds };
    });
  };

  const applyPreset = (presetKey: string) => {
    let thresholds: GradeThreshold[] = [];
    let name = "";

    if (presetKey === "10pt_cbgs") {
      name = "10-Point Scale (CBGS)";
      thresholds = [
        { grade: "O", gradePoint: 10, minPercentage: 80, maxPercentage: 100, performanceRemark: "Outstanding" },
        { grade: "A", gradePoint: 9, minPercentage: 75, maxPercentage: 79.99, performanceRemark: "Excellent" },
        { grade: "B", gradePoint: 8, minPercentage: 70, maxPercentage: 74.99, performanceRemark: "Very Good" },
        { grade: "C", gradePoint: 7, minPercentage: 60, maxPercentage: 69.99, performanceRemark: "Good" },
        { grade: "D", gradePoint: 6, minPercentage: 50, maxPercentage: 59.99, performanceRemark: "Fair" },
        { grade: "E", gradePoint: 5, minPercentage: 45, maxPercentage: 49.99, performanceRemark: "Average" },
        { grade: "P", gradePoint: 4, minPercentage: 40, maxPercentage: 44.99, performanceRemark: "Pass" },
        { grade: "F", gradePoint: 0, minPercentage: 0, maxPercentage: 39.99, performanceRemark: "Fail" },
      ];
    } else if (presetKey === "7pt") {
      name = "7-Point Scale";
      thresholds = [
        { grade: "O", gradePoint: 7, minPercentage: 70, maxPercentage: 100, performanceRemark: "Outstanding" },
        { grade: "A", gradePoint: 6, minPercentage: 60, maxPercentage: 69.99, performanceRemark: "Very Good" },
        { grade: "B", gradePoint: 5, minPercentage: 55, maxPercentage: 59.99, performanceRemark: "Good" },
        { grade: "C", gradePoint: 4, minPercentage: 50, maxPercentage: 54.99, performanceRemark: "Fair" },
        { grade: "D", gradePoint: 3, minPercentage: 45, maxPercentage: 49.99, performanceRemark: "Average" },
        { grade: "E", gradePoint: 2, minPercentage: 40, maxPercentage: 44.99, performanceRemark: "Pass" },
        { grade: "F", gradePoint: 1, minPercentage: 0, maxPercentage: 39.99, performanceRemark: "Fail" },
      ];
    } else if (presetKey === "10pt_revised") {
      name = "10-Point Scale (Revised)";
      thresholds = [
        { grade: "O", gradePoint: 10, minPercentage: 80, maxPercentage: 100, performanceRemark: "Outstanding" },
        { grade: "A+", gradePoint: 9, minPercentage: 70, maxPercentage: 79.99, performanceRemark: "Excellent" },
        { grade: "A", gradePoint: 8, minPercentage: 60, maxPercentage: 69.99, performanceRemark: "Very Good" },
        { grade: "B+", gradePoint: 7, minPercentage: 55, maxPercentage: 59.99, performanceRemark: "Good" },
        { grade: "B", gradePoint: 6, minPercentage: 50, maxPercentage: 54.99, performanceRemark: "Above Average" },
        { grade: "C", gradePoint: 5, minPercentage: 45, maxPercentage: 49.99, performanceRemark: "Average" },
        { grade: "D", gradePoint: 4, minPercentage: 40, maxPercentage: 44.99, performanceRemark: "Pass" },
        { grade: "F", gradePoint: 0, minPercentage: 0, maxPercentage: 39.99, performanceRemark: "Fail" },
      ];
    }

    if (thresholds.length > 0) {
      setCurrentGradeMaster({
        ...currentGradeMaster,
        name: currentGradeMaster.name || name,
        thresholds: thresholds,
      });
    }
  };

  // --- Pattern Functions ---
  const resetPatternForm = () => {
    setIsEditingPattern(false);
    setPatternName("");
    setPatternDescription("");
    setEditingPatternId(null);
  };

  const fetchPatterns = async (showAlertInModal = false) => {
    setLoading(true);
    try {
      const data = await OrdinanceService.getPatterns();
      setPatterns(data);
      setPatternOptions(
        data.map((p) => ({ value: p.patternId || "", label: p.patternName })),
      );
    } catch {
      const alertPayload = {
        variant: "error" as const,
        title: "Error",
        message: "Failed to fetch patterns.",
      };
      if (showAlertInModal) setPatternModalAlert(alertPayload);
      else setPageAlert(alertPayload);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOrUpdatePattern = async () => {
    const problem = nameCharsProblem(patternName) || nameCharsProblem(patternDescription);
    if (problem) {
      setPatternFieldError(problem);
      return;
    }
    setPatternFieldError(null);
    if (!patternName.trim()) {
      setPatternModalAlert({
        variant: "warning",
        title: "Validation Error",
        message: "Pattern Name cannot be empty.",
      });
      return;
    }
    setIsSubmitting(true);
    try {
      const payload: PatternData = {
        patternId: isEditingPattern ? editingPatternId! : undefined,
        patternName: patternName,
        description: patternDescription,
      };
      const response = isEditingPattern
        ? await OrdinanceService.updatePattern(payload)
        : await OrdinanceService.savePattern(payload);

      if (response.success) {
        setPatternModalAlert({
          variant: "success",
          title: "Success!",
          message: response.message,
        });
        resetPatternForm();
        invalidateBootstrap(); // other screens' pattern drop-downs
        await fetchPatterns(true);
      } else {
        setPatternModalAlert({
          variant: "error",
          title: "Error!",
          message: response.message || "Operation failed.",
        });
      }
    } catch (error) {
      const apiMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setPatternModalAlert({
        variant: "error",
        title: "Error!",
        message: apiMessage || "An unexpected error occurred.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePattern = async (patternId: string) => {
    Swal.fire({
      title: "Confirm Delete of Pattern?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete it!",
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const response = await OrdinanceService.deletePattern(patternId);
          if (response.success) {
            setPatternModalAlert({
              variant: "success",
              title: "Deleted!",
              message: response.message,
            });
            invalidateBootstrap(); // other screens' pattern drop-downs
            fetchPatterns(true);
          } else {
            setPatternModalAlert({
              variant: "error",
              title: "Error!",
              message: response.message || "Failed to delete pattern.",
            });
          }
        } catch (error) {
          const apiMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
          setPatternModalAlert({
            variant: "error",
            title: "Error!",
            message: apiMessage || "An unexpected error occurred.",
          });
        }
      }
    });
  };

  const openPatternModalForNew = () => {
    resetPatternForm();
    setPatternModalAlert(null);
    setIsPatternModalOpen(true);
  };

  const openPatternModalForEdit = (patternToEdit: PatternData) => {
    setIsEditingPattern(true);
    setEditingPatternId(patternToEdit.patternId || null);
    setPatternName(patternToEdit.patternName);
    setPatternDescription(patternToEdit.description);
    setPatternModalAlert(null);
    setIsPatternModalOpen(true);
  };

  // --- RuleSet Functions ---
  const resetRuleSetForm = () => {
    setIsEditingRuleSet(false);
    setRuleSetName("");
    setIsRuleSetActive(false);
    setEditingRuleSetId(null);
  };

  const fetchRuleSets = async (patternId: string, showAlertInModal = false) => {
    try {
      const data = await OrdinanceService.getRuleSets(patternId);
      setRuleSets(data);
      setRuleSetOptions(
        data
          .filter((rs) => rs.isActive)
          .map((rs) => ({ value: rs.ruleSetId || "", label: rs.name })),
      );
    } catch {
      const alertPayload = {
        variant: "error" as const,
        title: "Error",
        message: "Failed to fetch RuleSets.",
      };
      if (showAlertInModal) setRuleSetModalAlert(alertPayload);
      else setPageAlert(alertPayload);
    }
  };

  const openRuleSetModalForNew = () => {
    resetRuleSetForm();
    setRuleSetModalAlert(null);
    setIsRuleSetModalOpen(true);
    setIsRuleSetActive(false);
  };

  const openRuleSetModalForEdit = (ruleSetToEdit: RuleSetData) => {
    setIsEditingRuleSet(true);
    setEditingRuleSetId(ruleSetToEdit.ruleSetId!);
    setRuleSetName(ruleSetToEdit.name);
    setRuleSetExamType(ruleSetToEdit.examType || "");
    setIsRuleSetActive(ruleSetToEdit.isActive);
    setRuleSetModalAlert(null);
    setIsRuleSetModalOpen(true);
  };

  const handleSaveOrUpdateRuleSet = async () => {
    const problem = nameCharsProblem(ruleSetName);
    if (problem) {
      setRuleSetFieldError(problem);
      return;
    }
    setRuleSetFieldError(null);
    if (!ruleSetName.trim()) {
      setRuleSetModalAlert({
        variant: "warning",
        title: "Validation Error",
        message: "Exam Type RuleSet Name cannot be empty.",
      });
      return;
    }
    if (!ruleSetExamType) {
      setRuleSetModalAlert({
        variant: "warning",
        title: "Validation Error",
        message: "Please select an Exam Type for this RuleSet.",
      });
      return;
    }
    if (!pattern) {
      setRuleSetModalAlert({
        variant: "error",
        title: "Error",
        message: "A pattern must be selected.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: RuleSetData = {
        ruleSetId: isEditingRuleSet ? editingRuleSetId! : undefined,
        name: ruleSetName,
        examType: ruleSetExamType,
        isActive: isRuleSetActive,
        patternId: pattern,
      };

      const response = isEditingRuleSet
        ? await OrdinanceService.updateRuleSet(payload)
        : await OrdinanceService.saveRuleSet(payload);

      if (response.success) {
        setRuleSetModalAlert({
          variant: "success",
          title: "Success!",
          message: response.message,
        });
        resetRuleSetForm();
        await fetchRuleSets(pattern, true);
      } else {
        setRuleSetModalAlert({
          variant: "error",
          title: "Error!",
          message: response.message || "Operation failed.",
        });
      }
    } catch (error) {
      const apiMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setRuleSetModalAlert({
        variant: "error",
        title: "Error!",
        message: apiMessage || "An unexpected error occurred.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRuleSet = async (ruleSetId: string) => {
    Swal.fire({
      title: "Are you sure?",
      text: "This will delete the ruleset and all associated rules!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete it!",
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const response = await OrdinanceService.deleteRuleSet(ruleSetId);
          if (response.success) {
            setRuleSetModalAlert({
              variant: "success",
              title: "Deleted!",
              message: response.message,
            });
            fetchRuleSets(pattern, true);
          } else {
            setRuleSetModalAlert({
              variant: "error",
              title: "Error!",
              message: response.message || "Failed to delete ruleset.",
            });
          }
        } catch (error) {
          const apiMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
          setRuleSetModalAlert({
            variant: "error",
            title: "Error!",
            message: apiMessage || "An unexpected error occurred.",
          });
        }
      }
    });
  };

  // --- Rule Functions ---
  // The editor is closed whenever another rule set is picked.
  useEffect(() => {
    setRuleViewMode("list");
  }, [ruleSet]);

  const isDirty = ruleViewMode === "form" && JSON.stringify(currentRule) !== savedRuleJson;

  // Warn on reload / closing the tab while the editor has unsaved edits.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  /** Resolves true when it is fine to leave the editor (nothing unsaved, or the user agreed to discard). */
  const confirmDiscard = async (): Promise<boolean> => {
    if (!isDirty) return true;
    const result = await Swal.fire({
      title: "Discard your changes?",
      text: "This rule has changes that have not been saved. If you leave now they will be lost.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Discard changes",
      cancelButtonText: "Keep editing",
    });
    return result.isConfirmed;
  };


  const fetchRules = async (ruleSetId: string) => {
    try {
      const data = await OrdinanceService.getRules(ruleSetId);
      setRules(data);
    } catch {
      setPageAlert({
        variant: "error",
        title: "Error",
        message: "Failed to fetch Rules.",
      });
    }
  };

  const openEditor = (rule: Rule) => {
    setCurrentRule(rule);
    setSavedRuleJson(JSON.stringify(rule));
    setRuleErrors(null);
    setRuleAlert(null);
    setRuleViewMode("form");
  };

  const handleCreateRule = () => {
    // New rules run last; the order is changed on the list.
    const nextPriority = rules.reduce((max, r) => Math.max(max, r.priority), 0) + 1;
    openEditor(newRule(ruleSet, nextPriority));
  };

  const handleEditRule = (rule: Rule) => openEditor(cloneRuleForEdit(rule));

  const handleBackToList = async () => {
    if (await confirmDiscard()) setRuleViewMode("list");
  };

  const handleSaveRule = async () => {
    const errors = validateRule(currentRule);
    setRuleErrors(errors);
    if (errors.count > 0) {
      setRuleAlert({
        variant: "warning",
        title: "Please check the rule",
        message: "Some details are missing or need fixing. They are marked below.",
      });
      return;
    }
    setRuleAlert(null);

    setIsRuleSubmitting(true);
    try {
      const payload = { ...currentRule, ruleSetId: ruleSet };
      const isUpdate = !!currentRule.ruleId;
      const response = isUpdate
        ? await OrdinanceService.updateRule(payload)
        : await OrdinanceService.saveRule(payload);

      if (response.success) {
        Swal.fire({
          title: isUpdate ? "Updated!" : "Saved!",
          text: response.message,
          icon: "success",
          showConfirmButton: false,
          timer: 1500,
        });
        setSavedRuleJson(JSON.stringify(currentRule)); // nothing unsaved any more
        setRuleViewMode("list");
        fetchRules(ruleSet);
      } else {
        setRuleAlert({
          variant: "error",
          title: "Error",
          message: response.message || "Operation failed.",
        });
      }
    } catch (error) {
      const apiMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setRuleAlert({
        variant: "error",
        title: "Error",
        message: apiMessage || "An unexpected error occurred while saving the rule.",
      });
    } finally {
      setIsRuleSubmitting(false);
    }
  };

  const ruleMeta = useMemo(() => ({ factDetails, actionDetails }), [factDetails, actionDetails]);
  const activeRuleSet = ruleSets.find((rs) => rs.ruleSetId === ruleSet);
  const activeRuleSetName = activeRuleSet?.name || ruleSetOptions.find((o) => o.value === ruleSet)?.label || "";
  const activePatternName = patterns.find((p) => p.patternId === pattern)?.patternName || "";


  const patternColumns = [
    { key: "patternName", label: "Pattern Name", sortable: true },
    { key: "description", label: "Description", sortable: false },
    {
      key: "actions",
      label: "Actions",
      render: (row: PatternData) => (
        <div className="flex gap-2 justify-end">
          <ActionButton tone="green" label={`Edit pattern ${row.patternName}`} onClick={() => openPatternModalForEdit(row)}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </ActionButton>
          {row.patternId && (
            <ActionButton tone="red" label={`Delete pattern ${row.patternName}`} onClick={() => handleDeletePattern(row.patternId!)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </ActionButton>
          )}
        </div>
      ),
    },
  ];

  const ruleSetColumns = [
    { key: "name", label: "Exam Type RuleSet", sortable: true },
    {
      key: "isActive",
      label: "Status",
      render: (row: RuleSetData) => (row.isActive ? "Active" : "Inactive"),
    },
    {
      key: "actions",
      label: "Actions",
      render: (row: RuleSetData) => (
        <div className="flex gap-2 justify-end">
          <ActionButton tone="green" label={`Edit RuleSet ${row.name}`} onClick={() => openRuleSetModalForEdit(row)}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </ActionButton>
          <ActionButton tone="red" label={`Delete RuleSet ${row.name}`} onClick={() => handleDeleteRuleSet(row.ruleSetId!)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </ActionButton>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="grid w-full grid-cols-1 gap-6">
        <ComponentCard title="Ordinance Editor">
          {pageAlert && ruleViewMode === "list" && (
            <Alert
              variant={pageAlert.variant}
              title={pageAlert.title}
              message={pageAlert.message}
              onClose={() => setPageAlert(null)}
            />
          )}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
            <div className="flex items-center gap-2">
              <div className="flex-grow lg:max-w-xs" role="group" aria-label="Pattern">
                <Select
                  options={patternOptions}
                  placeholder="Select Pattern"
                  value={pattern}
                  onChange={async (value) => {
                    if (!(await confirmDiscard())) return;
                    setPattern(value);
                    setRuleSet(""); // Reset RuleSet when Pattern changes
                  }}
                  disabled={loading}
                />
              </div>
              <ActionButton label="Add or manage patterns" onClick={openPatternModalForNew}>
                <Plus className="h-4 w-4" aria-hidden="true" />
              </ActionButton>
            </div>
            {pattern && (
              <div className="flex items-center gap-2">
                <div className="flex-grow" role="group" aria-label="Exam type RuleSet">
                  <Select
                    options={ruleSetOptions}
                    placeholder="Select Exam Type RuleSet"
                    value={ruleSet}
                    onChange={async (value) => {
                      if (!(await confirmDiscard())) return;
                      setRuleSet(value);
                    }}
                    disabled={!pattern || loading}
                  />
                </div>
                <ActionButton label="Add or manage exam type RuleSets" onClick={openRuleSetModalForNew}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </ActionButton>
              </div>
            )}
          </div>

          {/* Grade System Linking Section */}
          {ruleSet && (
            <div className="mt-6 border-2 border-brand-200 rounded-lg p-4 bg-brand-50/30">
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-md font-semibold text-brand-800">
                  Grade Point System
                </h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openGradeModalForNew}
                  className="gap-2 text-xs border-brand-300 text-brand-700 hover:bg-brand-100"
                >
                  <Plus className="h-3 w-3" /> Create New Scale
                </Button>
              </div>
              <p className="text-xs text-gray-500 mb-3">
                Select the grading scale (e.g., 10-Point, 7-Point) that applies when this exam type RuleSet is executed.
              </p>
              <div className="flex items-center gap-3 max-w-lg">
                <div className="flex-grow" role="group" aria-label="Grading system">
                  <Select
                    options={gradeMasterOptions}
                    placeholder="Select Grading System"
                    value={selectedGradeMaster}
                    onChange={setSelectedGradeMaster}
                  />
                </div>
                <Button
                  onClick={handleLinkGradeMaster}
                  disabled={isLinkingGrade || !selectedGradeMaster}
                  size="sm"
                  className="bg-brand-600 hover:bg-brand-700 text-white whitespace-nowrap"
                >
                  {isLinkingGrade ? "Linking…" : "Save Link"}
                </Button>
              </div>
            </div>
          )}

          {/* Rules Section - Only visible when a RuleSet is selected */}
          {ruleSet && (
            <div className="mt-4">
              {ruleViewMode === "list" ? (
                <>
                  <RuleList
                    ruleSetName={activeRuleSetName}
                    rules={rules}
                    meta={ruleMeta}
                    onAdd={handleCreateRule}
                    onTemplates={() => setIsTemplatesOpen(true)}
                    onEdit={handleEditRule}
                    onChanged={() => fetchRules(ruleSet)}
                    onAlert={setPageAlert}
                  />
                  <section className="mt-8 border-t pt-4" aria-label="Test on a student">
                    <button
                      type="button"
                      aria-expanded={isTestOpen}
                      onClick={() => setIsTestOpen((v) => !v)}
                      className="flex items-center gap-2 rounded text-base font-semibold text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 dark:text-white/90"
                    >
                      {isTestOpen ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
                      Test on a student
                    </button>
                    {isTestOpen && (
                      <div className="mt-3">
                        <TestOnStudentPanel
                          ruleSetId={ruleSet}
                          ruleSetName={activeRuleSetName}
                          patternName={activePatternName}
                          examType={activeRuleSet?.examType}
                        />
                      </div>
                    )}
                  </section>
                </>
              ) : (
                <RuleEditor
                  rule={currentRule}
                  onChange={setCurrentRule}
                  factOptions={metadataFacts}
                  operatorOptions={metadataOperators}
                  actionOptions={availableActions}
                  factDetails={factDetails}
                  actionDetails={actionDetails}
                  targetBaseOptions={targetBaseOptions}
                  errors={ruleErrors}
                  saving={isRuleSubmitting}
                  dirty={isDirty}
                  alert={ruleAlert}
                  onDismissAlert={() => setRuleAlert(null)}
                  onSave={handleSaveRule}
                  onBack={handleBackToList}
                />
              )}
            </div>
          )}
        </ComponentCard>
      </div>

      {ruleSet && (
        <RuleTemplatesDialog
          open={isTemplatesOpen}
          onClose={() => setIsTemplatesOpen(false)}
          ruleSetId={ruleSet}
          existingRules={rules}
          onCreated={() => {
            fetchRules(ruleSet);
          }}
        />
      )}


      {/* Pattern Management Modal */}
      <Modal
        isOpen={isPatternModalOpen}
        onClose={() => setIsPatternModalOpen(false)}
        className="max-w-2xl p-6"
      >
        <h2 className="text-xl font-semibold my-4">
          {isEditingPattern ? "Edit Pattern" : "Manage Patterns"}
        </h2>
        <div className="space-y-4 pb-4 mb-4">
          <Input
            id="pattern-name"
            label="Pattern Name"
            value={patternName}
            onChange={(e) => {
              setPatternName(e.target.value);
              setPatternFieldError(null);
            }}
            placeholder="Enter new or edit existing pattern name"
            maxLength={50}
            error={!!patternFieldError}
            hint={patternFieldError ?? undefined}
          />
          <Input
            id="pattern-description"
            label="Description"
            value={patternDescription}
            onChange={(e) => {
              setPatternDescription(e.target.value);
              setPatternFieldError(null);
            }}
            maxLength={200}
          />
        </div>
        <div className="mt-4 flex justify-end items-center gap-3">
          <div className="flex-grow min-h-10">
            {patternModalAlert && (
              <Alert
                variant={patternModalAlert.variant}
                title={patternModalAlert.title}
                message={patternModalAlert.message}
                onClose={() => setPatternModalAlert(null)}
              />
            )}
          </div>
          <Button
            variant="outline"
            className=" text-green-800 border-green-800 hover:bg-green-100"
            onClick={handleSaveOrUpdatePattern}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Saving…"
              : isEditingPattern
                ? "Update Pattern"
                : "Save Pattern"}
          </Button>
          <Button
            className=" text-red-800 border-red-800 hover:bg-red-100"
            variant="outline"
            onClick={resetPatternForm}
          >
            Clear
          </Button>
        </div>
        <h3 className="text-lg font-semibold mt-6 mb-2">Existing Patterns</h3>
        <div>
          <DataTable
            data={patterns}
            columns={patternColumns}
            searchKeys={["patternName", "description"]}
            filters={filters}
            pageSizeOptions={[5, 10, 20]}
          />
        </div>
        <div className="border-t mt-6 pt-4 flex justify-end">
          <Button
            variant="outline"
            onClick={() => setIsPatternModalOpen(false)}
          >
            Close
          </Button>
        </div>
      </Modal>

      {/* RuleSet Management Modal */}
      <Modal
        isOpen={isRuleSetModalOpen}
        onClose={() => setIsRuleSetModalOpen(false)}
        className="max-w-2xl p-6"
      >
        <h2 className="text-xl font-semibold my-4">
          {isEditingRuleSet ? "Edit Exam Type RuleSet" : "Manage Exam Type RuleSets"}
        </h2>

        <div className="space-y-4 border-b pb-4 mb-4">
          <Input
            id="ruleset-name"
            label="Exam Type RuleSet Name"
            value={ruleSetName}
            onChange={(e) => {
              setRuleSetName(e.target.value);
              setRuleSetFieldError(null);
            }}
            maxLength={100}
            placeholder="e.g. Regular Ordinance Rules"
            error={!!ruleSetFieldError}
            hint={ruleSetFieldError ?? undefined}
          />
          <FieldSelect
            label="Exam Type"
            options={EXAM_TYPES}
            value={ruleSetExamType}
            onChange={setRuleSetExamType}
            placeholder="Select Exam Type (Required)"
            hint="This links the RuleSet to exams of this type (e.g. Regular, KT)."
          />
          <Switch
            label="Is Active"
            key={editingRuleSetId || "new"}
            defaultChecked={isRuleSetActive}
            onChange={setIsRuleSetActive}
          />
        </div>

        <div className="mt-4 flex justify-end items-center gap-3">
          <div className="flex-grow min-h-10">
            {ruleSetModalAlert && (
              <Alert
                variant={ruleSetModalAlert.variant}
                title={ruleSetModalAlert.title}
                message={ruleSetModalAlert.message}
                onClose={() => setRuleSetModalAlert(null)}
              />
            )}
          </div>

          <Button
            className=" text-green-800 border-green-800 hover:bg-green-100"
            variant="outline"
            onClick={handleSaveOrUpdateRuleSet}
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Saving…"
              : isEditingRuleSet
                ? "Update Exam Type RuleSet"
                : "Save Exam Type RuleSet"}
          </Button>

          <Button
            variant="outline"
            className=" text-red-800 border-red-800 hover:bg-red-100"
            onClick={resetRuleSetForm}
          >
            Clear
          </Button>
        </div>

        <h3 className="text-lg font-semibold mt-6 mb-2">Existing Exam Type RuleSets</h3>
        <div>
          <DataTable
            data={ruleSets}
            columns={ruleSetColumns}
            searchKeys={["name"]}
            filters={filters}
            pageSizeOptions={[5, 10, 20]}
          />
        </div>
        <div className="border-t mt-6 pt-4 flex justify-end">
          <Button
            variant="outline"
            onClick={() => setIsRuleSetModalOpen(false)}
          >
            Close
          </Button>
        </div>
      </Modal>

      {/* Grade Master Modal */}
      <Modal
        isOpen={isGradeModalOpen}
        onClose={() => setIsGradeModalOpen(false)}
        className="max-w-4xl p-6"
      >
        <h2 className="text-xl font-semibold my-4">Create Grading System</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <Input
            id="grade-system-name"
            label="System Name"
            value={currentGradeMaster.name}
            onChange={(e) => {
              const val = e.target.value;
              if (/^[a-zA-Z\s]*$/.test(val)) {
                setCurrentGradeMaster({ ...currentGradeMaster, name: val });
              }
            }}
            placeholder="e.g., Mumbai University Scale"
            maxLength={100}
          />
          <Input
            id="grade-system-description"
            label="Description"
            value={currentGradeMaster.description}
            onChange={(e) => {
              const val = e.target.value;
              if (/^[a-zA-Z\s]*$/.test(val)) {
                setCurrentGradeMaster({ ...currentGradeMaster, description: val });
              }
            }}
            placeholder="Optional"
            maxLength={200}
          />
          <div className="md:col-span-2">
            <FieldSelect
              label="Populate from Preset (Optional)"
              options={GRADE_PRESETS}
              value=""
              onChange={(val) => applyPreset(val)}
              placeholder="Choose a standard scale to auto-fill thresholds…"
            />
          </div>
        </div>

        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <h4 className="text-md font-medium text-gray-700">Grade Thresholds</h4>
            <Button size="sm" variant="outline" onClick={addThreshold} className="text-xs">
              <Plus className="h-3 w-3 mr-1" /> Add Row
            </Button>
          </div>
          <div className="border rounded-md overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-100 text-gray-600 uppercase">
                <tr>
                  <th className="px-4 py-2 min-w-[80px]">Grade</th>
                  <th className="px-4 py-2 min-w-[80px]">Point</th>
                  <th className="px-4 py-2 min-w-[100px]">Min %</th>
                  <th className="px-4 py-2 min-w-[100px]">Max %</th>
                  <th className="px-4 py-2 min-w-[150px]">Remark</th>
                  <th className="px-4 py-2 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {currentGradeMaster.thresholds.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-4 text-center text-gray-400">
                      No thresholds defined.
                    </td>
                  </tr>
                )}
                {currentGradeMaster.thresholds.map((t, idx) => (
                  <tr key={idx} className="bg-white">
                    <td className="px-2 py-2">
                      <Input
                        value={t.grade}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          // Allow empty (for delete) or exactly one capital letter
                          if (val === "" || /^[A-Z]$/.test(val)) {
                            updateThreshold(idx, "grade", val);
                          }
                        }}
                        placeholder="A"
                        maxLength={1}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        type="number"
                        value={t.gradePoint.toString()}
                        onChange={(e) => updateThreshold(idx, "gradePoint", parseInt(e.target.value) || 0)}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        type="number"
                        step={0.01}
                        value={t.minPercentage.toString()}
                        onChange={(e) => updateThreshold(idx, "minPercentage", parseFloat(e.target.value) || 0)}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        type="number"
                        step={0.01}
                        value={t.maxPercentage.toString()}
                        onChange={(e) => updateThreshold(idx, "maxPercentage", parseFloat(e.target.value) || 0)}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        value={t.performanceRemark}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (/^[a-zA-Z\s]*$/.test(val)) {
                            updateThreshold(idx, "performanceRemark", val);
                          }
                        }}
                        placeholder="Outstanding"
                        maxLength={50}
                      />
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button type="button" aria-label={`Remove threshold row ${idx + 1}`} onClick={() => removeThreshold(idx)} className="text-red-500 hover:text-red-700 p-1 mt-2">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end items-center gap-3 border-t pt-4">
          <div className="flex-grow min-h-10">
            {gradeModalAlert && (
              <Alert variant={gradeModalAlert.variant} title={gradeModalAlert.title} message={gradeModalAlert.message} />
            )}
          </div>
          <Button variant="outline" onClick={() => setIsGradeModalOpen(false)}>Cancel</Button>
          <Button onClick={handleSaveGradeMaster} disabled={isGradeSubmitting} className="bg-brand-600 hover:bg-brand-700 text-white">
            {isGradeSubmitting ? "Saving…" : "Save System"}
          </Button>
        </div>
      </Modal>
    </>
  );
}