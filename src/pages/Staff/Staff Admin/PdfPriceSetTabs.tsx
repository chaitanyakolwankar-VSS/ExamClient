import { useState } from "react";
import Swal from "sweetalert2";
import { Plus, Settings2, Trash2 } from "lucide-react";
import {
  DEFAULT_PDF_RULES,
  resolveSubjectEvalRates,
  resolvePharmacyLabAllowanceRates,
  resolveTheoryRateFromRules,
  resolveRoleRateFromRules,
  getCurriculumOptions,
  getProgramLevelOptions,
  getExamHourOptions,
} from "../../../services/BillingService";
import type {
  BillingPriceSet,
  BillingRates,
  PdfPriceSetRules,
  ConductHourRates,
  CustomBillingRole,
  CurriculumType,
  ProgramLevel,
  ExamHours,
} from "../../../services/BillingService";

export type PriceSetTabId = "supervision" | "theory" | "pharmacy_allowances" | "custom_roles";

interface Props {
  activeTab: PriceSetTabId;
  setActiveTab: (t: PriceSetTabId) => void;
  rules: PdfPriceSetRules;
  updateRules: (mutator: (draft: PdfPriceSetRules) => void) => void;
  activeSet?: BillingPriceSet;
  updateBaseRate?: (key: keyof BillingRates, val: number) => void;
}

const numInputCls =
  "w-20 rounded-md border border-gray-300 bg-white px-2 py-1 text-right text-xs font-bold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const CONDUCT_ROWS: Array<{
  key: keyof PdfPriceSetRules["conductByHours"];
  label: string;
  quantum: string;
}> = [
  { key: "chief_conductor", label: "Chief Conductor", quantum: "1 per Center" },
  { key: "joint_chief_conductor", label: "Joint Chief Conductor", quantum: "1 per Center" },
  { key: "senior_supervisor", label: "Senior Supervisor", quantum: "1 per 8 blocks" },
  { key: "understudy_supervisor", label: "Understudy Supervisor", quantum: "1 per 10 blocks" },
  { key: "junior_supervisor", label: "Junior Supervisor", quantum: "1 per Block" },
  { key: "clerk_accountant", label: "Clerk / Accountant", quantum: "1 per Center" },
  { key: "peon_waterman", label: "Peon / Water-man", quantum: "2 per Center" },
  { key: "bell_boy_allied", label: "Bell-boy / Watchman / Sweeper", quantum: "3 up to 500; +1/200" },
];

export function PdfPriceSetTabs({
  activeTab,
  setActiveTab,
  rules,
  updateRules,
  activeSet,
  updateBaseRate,
}: Props) {
  const numVal = (v: string) => Math.max(0, Number(v) || 0);
  const curriculumOptions = getCurriculumOptions(rules);
  const levelOptions = getProgramLevelOptions(rules);
  const hourOptions = getExamHourOptions(rules);

  const [supMode, setSupMode] = useState<CurriculumType>("Non-NEP");
  const [supLevel, setSupLevel] = useState<ProgramLevel>("UG");
  const [theoryMode, setTheoryMode] = useState<CurriculumType>("Non-NEP");
  const [theoryLevel, setTheoryLevel] = useState<ProgramLevel>("UG");
  const [theoryHours, setTheoryHours] = useState<ExamHours>("3h");
  const [pharmMode, setPharmMode] = useState<CurriculumType>("Non-NEP");
  const [pharmLevel, setPharmLevel] = useState<ProgramLevel>("UG");
  const [pharmHours, setPharmHours] = useState<ExamHours>("3h");
  const [showAdvancedCap, setShowAdvancedCap] = useState(false);
  const [showLegacyTiers, setShowLegacyTiers] = useState(false);

  // Quick adders & Manage drawer for Curriculum, Time Series, and Level
  const [addingDimension, setAddingDimension] = useState<"curriculum" | "hours" | "level" | null>(null);
  const [newDimensionText, setNewDimensionText] = useState("");
  const [showManageDimensions, setShowManageDimensions] = useState(false);

  const handleAddDimension = () => {
    const val = newDimensionText.trim();
    if (!val || !addingDimension) return;
    if (addingDimension === "curriculum") {
      updateRules((d) => {
        d.hiddenCurriculums = (d.hiddenCurriculums || []).filter((x) => x !== val);
        if (![...(d.customCurriculums || []), "Non-NEP", "NEP"].includes(val)) {
          d.customCurriculums = [...(d.customCurriculums || []), val];
        }
      });
      setSupMode(val);
      setTheoryMode(val);
      setPharmMode(val);
    } else if (addingDimension === "level") {
      updateRules((d) => {
        d.hiddenLevels = (d.hiddenLevels || []).filter((x) => x !== val);
        if (![...(d.customLevels || []), "UG", "PG", "PET", "PhD"].includes(val)) {
          d.customLevels = [...(d.customLevels || []), val];
        }
      });
      setSupLevel(val);
      setTheoryLevel(val);
      setPharmLevel(val);
    } else if (addingDimension === "hours") {
      const id = val.toLowerCase().replace(/\s+/g, "");
      updateRules((d) => {
        d.hiddenHours = (d.hiddenHours || []).filter((x) => x !== id);
        if (![...(d.customHours || []).map((h) => h.id), "3h", "2.5h", "2h", "1h"].includes(id)) {
          d.customHours = [...(d.customHours || []), { id, label: val }];
        }
      });
      setTheoryHours(id);
      setPharmHours(id);
    }
    setNewDimensionText("");
    setAddingDimension(null);
  };

  const handleRemoveCurriculum = (curr: string) => {
    if (curriculumOptions.length <= 1) return;
    const nextFallback = curriculumOptions.find((x) => x !== curr) || "Non-NEP";
    updateRules((d) => {
      d.customCurriculums = (d.customCurriculums || []).filter((x) => x !== curr);
      if (["Non-NEP", "NEP"].includes(curr)) {
        d.hiddenCurriculums = Array.from(new Set([...(d.hiddenCurriculums || []), curr]));
      }
    });
    if (supMode === curr) setSupMode(nextFallback);
    if (theoryMode === curr) setTheoryMode(nextFallback);
    if (pharmMode === curr) setPharmMode(nextFallback);
  };

  const handleRemoveLevel = (lvl: string) => {
    if (levelOptions.length <= 1) return;
    const nextFallback = levelOptions.find((x) => x !== lvl) || "UG";
    updateRules((d) => {
      d.customLevels = (d.customLevels || []).filter((x) => x !== lvl);
      if (["UG", "PG", "PET", "PhD"].includes(lvl)) {
        d.hiddenLevels = Array.from(new Set([...(d.hiddenLevels || []), lvl]));
      }
    });
    if (supLevel === lvl) setSupLevel(nextFallback);
    if (theoryLevel === lvl) setTheoryLevel(nextFallback);
    if (pharmLevel === lvl) setPharmLevel(nextFallback);
  };

  const handleRemoveHour = (hId: string) => {
    if (hourOptions.length <= 1) return;
    const nextFallback = hourOptions.find((x) => x.id !== hId)?.id || "3h";
    updateRules((d) => {
      d.customHours = (d.customHours || []).filter((x) => x.id !== hId);
      if (["3h", "2.5h", "2h", "1h"].includes(hId)) {
        d.hiddenHours = Array.from(new Set([...(d.hiddenHours || []), hId]));
      }
    });
    if (theoryHours === hId) setTheoryHours(nextFallback);
    if (pharmHours === hId) setPharmHours(nextFallback);
  };

  const confirmRemoveDimension = async (
    kind: "curriculum" | "level" | "hours",
    label: string,
    idOrVal: string
  ) => {
    const kindTitle =
      kind === "curriculum" ? "Curriculum" : kind === "level" ? "Program Level" : "Exam Time";
    const res = await Swal.fire({
      icon: "warning",
      title: `Remove ${kindTitle} "${label}"?`,
      text: `This will remove "${label}" from the Price Set and billing claim selectors. You can re-add it later using + Add.`,
      showCancelButton: true,
      confirmButtonText: "Yes, Remove",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626",
      didOpen: (el) => {
        const container = el.closest(".swal2-container") as HTMLElement | null;
        if (container) container.style.zIndex = "200000";
      },
    });
    if (!res.isConfirmed) return;

    if (kind === "curriculum") handleRemoveCurriculum(idOrVal);
    else if (kind === "level") handleRemoveLevel(idOrVal);
    else handleRemoveHour(idOrVal);

    Swal.fire({
      icon: "success",
      title: `${kindTitle} Removed`,
      text: `"${label}" has been removed.`,
      timer: 1300,
      showConfirmButton: false,
      didOpen: (el) => {
        const container = el.closest(".swal2-container") as HTMLElement | null;
        if (container) container.style.zIndex = "200000";
      },
    });
  };

  const renderDimensionToolbar = (opts: {
    curr: string;
    setCurr: (c: string) => void;
    lvl?: string;
    setLvl?: (l: string) => void;
    hrs?: string;
    setHrs?: (h: string) => void;
  }) => (
    <div className="space-y-3 rounded-xl border border-gray-200/80 bg-gray-50/70 p-3.5 dark:border-gray-700/80 dark:bg-gray-800/40">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5">
          {/* Curriculum Group */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Curriculum
            </span>
            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-gray-200 bg-white p-1 shadow-2xs dark:border-gray-700 dark:bg-gray-900">
              {curriculumOptions.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => opts.setCurr(m)}
                  className={`rounded-md px-3 py-1 text-[11px] font-bold transition-colors ${
                    opts.curr === m
                      ? "bg-indigo-600 text-white shadow-2xs"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setAddingDimension("curriculum");
                setNewDimensionText("");
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-indigo-300 bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-600 hover:bg-indigo-50 dark:border-indigo-700 dark:bg-gray-900 dark:text-indigo-400"
              title="Add new curriculum (e.g. CBCS, Autonomous)"
            >
              <Plus className="size-3" /> Add
            </button>
          </div>

          {/* Level Group */}
          {opts.lvl !== undefined && opts.setLvl && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Level
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-gray-200 bg-white p-1 shadow-2xs dark:border-gray-700 dark:bg-gray-900">
                {levelOptions.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => opts.setLvl!(l)}
                    className={`rounded-md px-3 py-1 text-[11px] font-bold transition-colors ${
                      opts.lvl === l
                        ? "bg-purple-600 text-white shadow-2xs"
                        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800"
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddingDimension("level");
                  setNewDimensionText("");
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-purple-300 bg-white px-2.5 py-1 text-[11px] font-bold text-purple-600 hover:bg-purple-50 dark:border-purple-700 dark:bg-gray-900 dark:text-purple-400"
                title="Add new level (e.g. Diploma, M.Phil)"
              >
                <Plus className="size-3" /> Add
              </button>
            </div>
          )}

          {/* Time Group */}
          {opts.hrs !== undefined && opts.setHrs && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Time
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-gray-200 bg-white p-1 shadow-2xs dark:border-gray-700 dark:bg-gray-900">
                {hourOptions.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => opts.setHrs!(h.id)}
                    className={`rounded-md px-3 py-1 text-[11px] font-bold transition-colors ${
                      opts.hrs === h.id
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800"
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddingDimension("hours");
                  setNewDimensionText("");
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-600 hover:bg-emerald-50 dark:border-emerald-700 dark:bg-gray-900 dark:text-emerald-400"
                title="Add new time slot (e.g. 4 Hrs, 1.5 Hrs)"
              >
                <Plus className="size-3" /> Add
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowManageDimensions((v) => !v)}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold shadow-2xs transition-colors ${
            showManageDimensions
              ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
          }`}
          title="Safely manage or remove Curriculums, Levels, and Time Slots"
        >
          <Settings2 className="size-3.5" />
          {showManageDimensions ? "Close Manage" : "Manage / Remove"}
        </button>
      </div>

      {showManageDimensions && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-gray-200 bg-white p-4 sm:grid-cols-3 dark:border-gray-700 dark:bg-gray-900">
          {/* Curriculums */}
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Curriculums ({curriculumOptions.length})
            </div>
            <div className="space-y-1.5">
              {curriculumOptions.map((c) => (
                <div
                  key={`m-curr-${c}`}
                  className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs font-semibold dark:border-gray-800 dark:bg-gray-800/60"
                >
                  <span>{c}</span>
                  <button
                    type="button"
                    disabled={curriculumOptions.length <= 1}
                    onClick={() => confirmRemoveDimension("curriculum", c, c)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-rose-950/40"
                    title={curriculumOptions.length <= 1 ? "At least one curriculum is required" : `Remove ${c}`}
                  >
                    <Trash2 className="size-3" /> Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Levels */}
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
              Program Levels ({levelOptions.length})
            </div>
            <div className="space-y-1.5">
              {levelOptions.map((l) => (
                <div
                  key={`m-lvl-${l}`}
                  className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs font-semibold dark:border-gray-800 dark:bg-gray-800/60"
                >
                  <span>{l}</span>
                  <button
                    type="button"
                    disabled={levelOptions.length <= 1}
                    onClick={() => confirmRemoveDimension("level", l, l)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-rose-950/40"
                    title={levelOptions.length <= 1 ? "At least one level is required" : `Remove ${l}`}
                  >
                    <Trash2 className="size-3" /> Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Exam Times */}
          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Exam Time Series ({hourOptions.length})
            </div>
            <div className="space-y-1.5">
              {hourOptions.map((h) => (
                <div
                  key={`m-hr-${h.id}`}
                  className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-xs font-semibold dark:border-gray-800 dark:bg-gray-800/60"
                >
                  <span>{h.label}</span>
                  <button
                    type="button"
                    disabled={hourOptions.length <= 1}
                    onClick={() => confirmRemoveDimension("hours", h.label, h.id)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-rose-950/40"
                    title={hourOptions.length <= 1 ? "At least one time slot is required" : `Remove ${h.label}`}
                  >
                    <Trash2 className="size-3" /> Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {addingDimension && (
        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={newDimensionText}
            onChange={(e) => setNewDimensionText(e.target.value)}
            placeholder={
              addingDimension === "curriculum"
                ? "Enter curriculum name (e.g. CBCS, R-2019)"
                : addingDimension === "level"
                  ? "Enter program level (e.g. Diploma, M.Phil)"
                  : "Enter time label (e.g. 4 Hrs, 1.5 Hrs)"
            }
            onKeyDown={(e) => e.key === "Enter" && handleAddDimension()}
            className="h-8 w-64 rounded-md border border-indigo-300 bg-white px-2.5 text-xs font-semibold text-gray-800 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
            autoFocus
          />
          <button
            type="button"
            onClick={handleAddDimension}
            className="h-8 rounded-md bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setAddingDimension(null)}
            className="h-8 rounded-md border border-gray-300 bg-white px-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-100"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );

  // New Custom Role builder state
  const [newRoleLabel, setNewRoleLabel] = useState("");
  const [newRoleCategory, setNewRoleCategory] = useState<"teaching" | "non_teaching">("teaching");
  const [newRoleUnit, setNewRoleUnit] = useState("day");
  const [newRoleRates, setNewRoleRates] = useState<Record<string, number>>({});

  const customRoles = rules.customRoles || [];

  const getCustomRoleRate = (cr: CustomBillingRole, curr: string): number => {
    if (cr.ratesByCurriculum && cr.ratesByCurriculum[curr] !== undefined) {
      return Number(cr.ratesByCurriculum[curr]) || 0;
    }
    if (curr === "NEP") return Number(cr.nepRate) || 0;
    if (curr === "Non-NEP") return Number(cr.nonNepRate) || 0;
    return Number(cr.nonNepRate) || 0;
  };

  const handleAddCustomRole = () => {
    const label = newRoleLabel.trim();
    if (!label) return;
    const id = `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const ratesByCurriculum: Record<string, number> = {};
    curriculumOptions.forEach((curr) => {
      ratesByCurriculum[curr] = Math.max(0, Number(newRoleRates[curr]) || 0);
    });
    const newRole: CustomBillingRole = {
      id,
      label,
      shortLabel: label.length > 16 ? `${label.slice(0, 15)}…` : label,
      category: newRoleCategory,
      unit: newRoleUnit.trim() || "day",
      nonNepRate: ratesByCurriculum["Non-NEP"] ?? 0,
      nepRate: ratesByCurriculum["NEP"] ?? 0,
      ratesByCurriculum,
    };
    updateRules((d) => {
      d.customRoles = [...(d.customRoles || []), newRole];
    });
    setNewRoleLabel("");
    setNewRoleRates({});
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        {/* 4-Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-800 dark:bg-gray-900/60">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "supervision" as const, label: "1. Supervision (By Hours)" },
              { id: "theory" as const, label: "2. Theory & Evaluation (NEP / Non-NEP)" },
              { id: "pharmacy_allowances" as const, label: "3. Pharmacy, Lab & Allowances" },
              { id: "custom_roles" as const, label: `4. Custom Roles (${customRoles.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors ${
                  activeTab === tab.id
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-gray-600 hover:bg-gray-200/70 dark:text-gray-300 dark:hover:bg-gray-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-4 space-y-4">
          {activeTab === "supervision" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                  Exam Hall Conduct &amp; Supervision Rates ({supMode} • {supLevel}) — Circular 3.1 A
                </span>
              </div>
              {renderDimensionToolbar({
                curr: supMode,
                setCurr: setSupMode,
                lvl: supLevel,
                setLvl: setSupLevel,
              })}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-gray-200 text-[10px] uppercase text-gray-500 dark:border-gray-700">
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Staffing Rule</th>
                      {hourOptions.map((h) => (
                        <th key={h.id} className="py-2 px-2 text-right">
                          {h.label} (₹)
                        </th>
                      ))}
                      <th className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setAddingDimension("hours");
                            setNewDimensionText("");
                          }}
                          className="inline-flex items-center gap-0.5 rounded border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100"
                          title="Add new time column"
                        >
                          <Plus className="size-3" /> Time
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {CONDUCT_ROWS.map((row) => {
                      const baseTable =
                        supMode === "NEP"
                          ? rules.nepConductByHours || DEFAULT_PDF_RULES.conductByHours
                          : rules.conductByHours;
                      const baseRow = baseTable[row.key];
                      const getRateForHour = (hId: string) => {
                        const m = rules.conductRatesByKey?.[supMode]?.[supLevel]?.[hId]?.[row.key];
                        if (typeof m === "number") return m;
                        if (hId === "1h") return baseRow.oneHr;
                        if (hId === "2h" || hId === "2.5h") return baseRow.twoHrs;
                        return baseRow.threeHrs;
                      };
                      const setRateForHour = (hId: string, val: number) =>
                        updateRules((d) => {
                          d.conductRatesByKey = d.conductRatesByKey || {};
                          d.conductRatesByKey[supMode] = d.conductRatesByKey[supMode] || {};
                          d.conductRatesByKey[supMode][supLevel] = d.conductRatesByKey[supMode][supLevel] || {};
                          d.conductRatesByKey[supMode][supLevel][hId] = d.conductRatesByKey[supMode][supLevel][hId] || {};
                          d.conductRatesByKey[supMode][supLevel][hId][row.key] = val;

                          if (supLevel === "UG" && (hId === "3h" || hId === "2h" || hId === "1h")) {
                            const hk: keyof ConductHourRates =
                              hId === "1h" ? "oneHr" : hId === "2h" ? "twoHrs" : "threeHrs";
                            if (supMode === "NEP") {
                              d.nepConductByHours =
                                d.nepConductByHours || structuredClone(DEFAULT_PDF_RULES.conductByHours);
                              d.nepConductByHours[row.key] = {
                                ...d.nepConductByHours[row.key],
                                [hk]: val,
                              };
                            } else if (supMode === "Non-NEP") {
                              d.conductByHours[row.key] = {
                                ...d.conductByHours[row.key],
                                [hk]: val,
                              };
                            }
                          }
                        });
                      return (
                        <tr key={row.key}>
                          <td className="py-2 pr-3 font-semibold text-gray-800 dark:text-gray-200">
                            {row.label}
                          </td>
                          <td className="py-2 pr-3 text-[11px] text-gray-500">{row.quantum}</td>
                          {hourOptions.map((h) => (
                            <td key={h.id} className="py-1.5 px-2 text-right">
                              <input
                                type="number"
                                min="0"
                                value={getRateForHour(h.id)}
                                onChange={(e) => setRateForHour(h.id, numVal(e.target.value))}
                                className={numInputCls}
                              />
                            </td>
                          ))}
                          <td />
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "theory" && (
            <div className="space-y-4">
              {renderDimensionToolbar({
                curr: theoryMode,
                setCurr: setTheoryMode,
                lvl: theoryLevel,
                setLvl: setTheoryLevel,
                hrs: theoryHours,
                setHrs: setTheoryHours,
              })}

              {activeSet && updateBaseRate && (() => {
                const evalRates = resolveSubjectEvalRates(rules, theoryMode, activeSet, theoryHours, theoryLevel);
                const hrsLabel = hourOptions.find((h) => h.id === theoryHours)?.label || theoryHours;
                return (
                  <div className={`rounded-xl border p-3 ${
                    theoryMode === "NEP"
                      ? "border-purple-200 bg-purple-50/40 dark:border-purple-900/50 dark:bg-purple-950/20"
                      : "border-indigo-100 bg-indigo-50/40 dark:border-indigo-900/50 dark:bg-indigo-950/20"
                  }`}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h4 className={`text-[11px] font-bold uppercase tracking-wider ${
                        theoryMode === "NEP"
                          ? "text-purple-900 dark:text-purple-200"
                          : "text-indigo-900 dark:text-indigo-200"
                      }`}>
                        Subject Evaluation &amp; Practical / Oral Rates ({theoryMode} • {theoryLevel} • {hrsLabel})
                      </h4>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        theoryMode === "NEP"
                          ? "bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300"
                          : "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300"
                      }`}>
                        {theoryMode} • {theoryLevel} • {hrsLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                      {(
                        [
                          { label: "Theory Books (/bk)", k: "theoryBooks" as const, baseKey: "theoryAssessmentRate" as const, val: evalRates.theoryBooks },
                          { label: "Term Work (TW) (/st)", k: "twRate" as const, baseKey: "twRate" as const, val: evalRates.twRate },
                          { label: "Practical Exam (/st)", k: "practicalRate" as const, baseKey: "practicalRate" as const, val: evalRates.practicalRate },
                          { label: "Oral Exam (/st)", k: "oralRate" as const, baseKey: "oralRate" as const, val: evalRates.oralRate },
                          { label: "Project Oral (/st)", k: "projectOralRate" as const, baseKey: "projectOralRate" as const, val: evalRates.projectOralRate },
                          { label: "Remun M.E. (/st)", k: "meRate" as const, baseKey: "meRate" as const, val: evalRates.meRate },
                          { label: "Term Test (IA) (/st)", k: "ttRate" as const, baseKey: "ttRate" as const, val: evalRates.ttRate },
                        ] as const
                      ).map((f) => (
                        <div key={`${theoryMode}-${theoryLevel}-${theoryHours}-${f.k}`} className="rounded-lg border border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-800/80">
                          <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300 truncate" title={f.label}>
                            {f.label}
                          </div>
                          <input
                            type="number"
                            min="0"
                            value={f.val}
                            onChange={(e) => {
                              const v = numVal(e.target.value);
                              updateRules((d) => {
                                d.subjectEvalByCurriculumLevelHours = d.subjectEvalByCurriculumLevelHours || {};
                                d.subjectEvalByCurriculumLevelHours[theoryMode] =
                                  d.subjectEvalByCurriculumLevelHours[theoryMode] || {};
                                d.subjectEvalByCurriculumLevelHours[theoryMode][theoryLevel] =
                                  d.subjectEvalByCurriculumLevelHours[theoryMode][theoryLevel] || {};
                                d.subjectEvalByCurriculumLevelHours[theoryMode][theoryLevel][theoryHours] = {
                                  ...(d.subjectEvalByCurriculumLevelHours[theoryMode][theoryLevel][theoryHours] || {}),
                                  [f.k]: v,
                                };

                                if (theoryLevel === "UG") {
                                  d.subjectEvalByCurriculumHours = d.subjectEvalByCurriculumHours || {};
                                  d.subjectEvalByCurriculumHours[theoryMode] =
                                    d.subjectEvalByCurriculumHours[theoryMode] || {};
                                  const curHourRates =
                                    d.subjectEvalByCurriculumHours[theoryMode]![theoryHours] || {};
                                  d.subjectEvalByCurriculumHours[theoryMode]![theoryHours] = {
                                    ...curHourRates,
                                    [f.k]: v,
                                  };
                                  if (theoryHours === "3h") {
                                    if (theoryMode === "NEP") {
                                      d.subjectEvalNep = { ...resolveSubjectEvalRates(d, "NEP", activeSet), [f.k]: v };
                                    } else if (theoryMode === "Non-NEP") {
                                      d.subjectEvalNonNep = { ...resolveSubjectEvalRates(d, "Non-NEP", activeSet), [f.k]: v };
                                      if (f.k === "theoryBooks") {
                                        d.nonNep.ugAssessment.m100_3h = v;
                                      }
                                    }
                                  }
                                }
                              });
                              if (theoryMode === "Non-NEP" && theoryLevel === "UG" && theoryHours === "3h" && f.k !== "theoryBooks") {
                                if (f.k === "practicalRate") {
                                  updateBaseRate("practicalRate", v);
                                  updateBaseRate("owpRate", v);
                                } else {
                                  updateBaseRate(f.baseKey, v);
                                }
                              }
                            }}
                            className={`${numInputCls} mt-1.5 w-full`}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* All-Levels Price Distribution Matrix (UG, PG, PET, PhD & Custom) */}
              <div className="rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900/40">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                      All Levels Price Distribution ({theoryMode} • {hourOptions.find((h) => h.id === theoryHours)?.label || theoryHours})
                    </h4>
                    <p className="text-[10px] text-gray-500">
                      Configure Assessment, Moderation, Paper Setting &amp; Revaluation rates for every level (UG, PG, PET, PhD &amp; custom).
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 text-[10px] uppercase text-gray-500 dark:border-gray-700">
                        <th className="py-1.5 pr-3">Program Level</th>
                        <th className="py-1.5 px-2 text-right">Assessment (/bk ₹)</th>
                        <th className="py-1.5 px-2 text-right">Moderation (/bk ₹)</th>
                        <th className="py-1.5 px-2 text-right">Paper Setting (₹)</th>
                        <th className="py-1.5 pl-2 text-right">Revaluation (/bk ₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {levelOptions.map((lvl) => {
                        const entry = rules.evalMatrixByCurriculumLevelHours?.[theoryMode]?.[lvl]?.[theoryHours];
                        const assVal =
                          typeof entry?.assessment === "number"
                            ? entry.assessment
                            : resolveTheoryRateFromRules(rules, {
                                curriculumType: theoryMode,
                                programLevel: lvl,
                                examHours: theoryHours,
                                isModerator: false,
                              });
                        const modVal =
                          typeof entry?.moderation === "number"
                            ? entry.moderation
                            : resolveTheoryRateFromRules(rules, {
                                curriculumType: theoryMode,
                                programLevel: lvl,
                                examHours: theoryHours,
                                isModerator: true,
                              });
                        const psVal =
                          typeof entry?.paperSetting === "number"
                            ? entry.paperSetting
                            : resolveRoleRateFromRules(rules, "paper_setter", {
                                curriculumType: theoryMode,
                                programLevel: lvl,
                                examHours: theoryHours,
                              });
                        const revVal =
                          typeof entry?.revaluation === "number"
                            ? entry.revaluation
                            : theoryMode === "NEP"
                              ? rules.nep.revaluation.ugOver2CrInt
                              : rules.nonNep.revaluation;

                        const setMatrixField = (
                          field: "assessment" | "moderation" | "paperSetting" | "revaluation",
                          val: number
                        ) =>
                          updateRules((d) => {
                            d.evalMatrixByCurriculumLevelHours = d.evalMatrixByCurriculumLevelHours || {};
                            d.evalMatrixByCurriculumLevelHours[theoryMode] =
                              d.evalMatrixByCurriculumLevelHours[theoryMode] || {};
                            d.evalMatrixByCurriculumLevelHours[theoryMode][lvl] =
                              d.evalMatrixByCurriculumLevelHours[theoryMode][lvl] || {};
                            d.evalMatrixByCurriculumLevelHours[theoryMode][lvl][theoryHours] = {
                              ...(d.evalMatrixByCurriculumLevelHours[theoryMode][lvl][theoryHours] || {}),
                              [field]: val,
                            };
                          });

                        return (
                          <tr key={`${theoryMode}-${theoryHours}-${lvl}`}>
                            <td className="py-2 pr-3 font-bold text-gray-800 dark:text-gray-200">{lvl}</td>
                            <td className="py-1.5 px-2 text-right">
                              <input
                                type="number"
                                min="0"
                                value={assVal}
                                onChange={(e) => setMatrixField("assessment", numVal(e.target.value))}
                                className={numInputCls}
                              />
                            </td>
                            <td className="py-1.5 px-2 text-right">
                              <input
                                type="number"
                                min="0"
                                value={modVal}
                                onChange={(e) => setMatrixField("moderation", numVal(e.target.value))}
                                className={numInputCls}
                              />
                            </td>
                            <td className="py-1.5 px-2 text-right">
                              <input
                                type="number"
                                min="0"
                                value={psVal}
                                onChange={(e) => setMatrixField("paperSetting", numVal(e.target.value))}
                                className={numInputCls}
                              />
                            </td>
                            <td className="py-1.5 pl-2 text-right">
                              <input
                                type="number"
                                min="0"
                                value={revVal}
                                onChange={(e) => setMatrixField("revaluation", numVal(e.target.value))}
                                className={numInputCls}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {(theoryMode === "Non-NEP" || theoryMode === "NEP") && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowLegacyTiers((v) => !v)}
                    className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {showLegacyTiers
                      ? "Hide Detailed PDF Marks / Credit Tier Defaults ▲"
                      : "Show Detailed PDF Marks / Credit Tier Defaults ▼"}
                  </button>
                </div>
              )}

              {showLegacyTiers && theoryMode === "Non-NEP" ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { label: "Paper Setting (UG/PG)", k: "paperSettingUgPg" as const },
                      { label: "CAP Allowance (/day)", k: "capAllowance" as const },
                      { label: "Internal Assess. (/student)", k: "internalAssessment" as const },
                      { label: "Revaluation (/A/b)", k: "revaluation" as const },
                    ].map((f) => (
                      <div key={f.k} className="rounded-lg border border-gray-200 bg-gray-50 p-2.5 dark:border-gray-700 dark:bg-gray-800/50">
                        <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">{f.label}</div>
                        <input
                          type="number"
                          min="0"
                          value={rules.nonNep[f.k]}
                          onChange={(e) =>
                            updateRules((d) => {
                              d.nonNep[f.k] = numVal(e.target.value);
                            })
                          }
                          className={`${numInputCls} mt-1.5 w-full`}
                        />
                      </div>
                    ))}
                  </div>

                  <div>
                    <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                      Answer Book Assessment &amp; Moderation (Per Paper ₹)
                    </h4>
                    <p className="mb-2 text-[10px] text-gray-500">
                      Per PDF 3.1 F Note 2: 1 Hr papers use the minimum (1–2 Hrs) rate; Supervision 1 Hr rates are in Tab 1.
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-gray-200 text-[10px] uppercase text-gray-500 dark:border-gray-700">
                            <th className="py-1.5 pr-2">Level &amp; Activity</th>
                            <th className="py-1.5 px-2 text-right">3 Hrs (100m)</th>
                            <th className="py-1.5 px-2 text-right">3 Hrs (75/80m)</th>
                            <th className="py-1.5 px-2 text-right">2–2.5 Hrs</th>
                            <th className="py-1.5 pl-2 text-right">1–2 Hrs (40–60m)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                          {(
                            [
                              { k: "ugAssessment", label: "UG — Assessment" },
                              { k: "ugModeration", label: "UG — Moderation" },
                              { k: "pgAssessment", label: "PG — Assessment" },
                              { k: "pgModeration", label: "PG — Moderation" },
                            ] as const
                          ).map((row) => (
                            <tr key={row.k}>
                              <td className="py-2 pr-2 font-semibold text-gray-800 dark:text-gray-200">
                                {row.label}
                              </td>
                              {(["m100_3h", "m75_80_3h", "m75_80_2_5h", "m40_60_2h"] as const).map(
                                (col) => (
                                  <td key={col} className="py-1.5 px-2 text-right">
                                    <input
                                      type="number"
                                      min="0"
                                      value={rules.nonNep[row.k][col]}
                                      onChange={(e) =>
                                        updateRules((d) => {
                                          d.nonNep[row.k][col] = numVal(e.target.value);
                                        })
                                      }
                                      className={numInputCls}
                                    />
                                  </td>
                                )
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : showLegacyTiers && theoryMode === "NEP" ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { label: "Paper Set (≤2 Cr Int)", k: "upTo2CrInt" as const },
                      { label: "Paper Set (≤2 Cr Ext)", k: "upTo2CrExt" as const },
                      { label: "Paper Set (>2 Cr Int)", k: "over2CrInt" as const },
                      { label: "Paper Set (>2 Cr Ext)", k: "over2CrExt" as const },
                    ].map((f) => (
                      <div key={f.k} className="rounded-lg border border-gray-200 bg-gray-50 p-2.5 dark:border-gray-700 dark:bg-gray-800/50">
                        <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">{f.label}</div>
                        <input
                          type="number"
                          min="0"
                          value={rules.nep.paperSetting[f.k]}
                          onChange={(e) =>
                            updateRules((d) => {
                              d.nep.paperSetting[f.k] = numVal(e.target.value);
                            })
                          }
                          className={`${numInputCls} mt-1.5 w-full`}
                        />
                      </div>
                    ))}
                  </div>

                  <div>
                    <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
                      NEP Answer Book Assessment &amp; Moderation (Per A/b ₹)
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-gray-200 text-[10px] uppercase text-gray-500 dark:border-gray-700">
                            <th className="py-1.5 pr-2">Activity</th>
                            <th className="py-1.5 px-2 text-right">UG ≤2Cr Int</th>
                            <th className="py-1.5 px-2 text-right">UG ≤2Cr Ext</th>
                            <th className="py-1.5 px-2 text-right">UG &gt;2Cr Int</th>
                            <th className="py-1.5 px-2 text-right">UG &gt;2Cr Ext</th>
                            <th className="py-1.5 px-2 text-right">PG &gt;2Cr Int</th>
                            <th className="py-1.5 pl-2 text-right">PG &gt;2Cr Ext</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                          {(["assessment", "moderation"] as const).map((sec) => (
                            <tr key={sec}>
                              <td className="py-2 pr-2 font-semibold capitalize text-gray-800 dark:text-gray-200">
                                {sec}
                              </td>
                              {(
                                [
                                  "ug2CrInt",
                                  "ug2CrExt",
                                  "ugOver2CrInt",
                                  "ugOver2CrExt",
                                  "pgOver2CrInt",
                                  "pgOver2CrExt",
                                ] as const
                              ).map((col) => (
                                <td key={col} className="py-1.5 px-2 text-right">
                                  <input
                                    type="number"
                                    min="0"
                                    value={rules.nep[sec][col]}
                                    onChange={(e) =>
                                      updateRules((d) => {
                                        d.nep[sec][col] = numVal(e.target.value);
                                      })
                                    }
                                    className={numInputCls}
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {activeTab === "pharmacy_allowances" && (() => {
            const pla = resolvePharmacyLabAllowanceRates(rules, pharmMode, pharmHours, pharmLevel);
            const pharmHrsLabel = hourOptions.find((h) => h.id === pharmHours)?.label || pharmHours;
            const setPlaField = <
              S extends "pharmacy" | "labSupport" | "allowances",
              K extends keyof PdfPriceSetRules[S]
            >(
              sec: S,
              key: K,
              val: number
            ) =>
              updateRules((d) => {
                d.pharmacyByCurriculumLevelHours = d.pharmacyByCurriculumLevelHours || {};
                d.pharmacyByCurriculumLevelHours[pharmMode] =
                  d.pharmacyByCurriculumLevelHours[pharmMode] || {};
                d.pharmacyByCurriculumLevelHours[pharmMode][pharmLevel] =
                  d.pharmacyByCurriculumLevelHours[pharmMode][pharmLevel] || {};
                const curBucket = d.pharmacyByCurriculumLevelHours[pharmMode][pharmLevel][pharmHours] || {};
                d.pharmacyByCurriculumLevelHours[pharmMode][pharmLevel][pharmHours] = {
                  ...curBucket,
                  [sec]: {
                    ...(curBucket[sec] || {}),
                    [key]: val,
                  },
                };
                if (pharmLevel === "UG") {
                  d.pharmacyByCurriculumHours = d.pharmacyByCurriculumHours || {};
                  d.pharmacyByCurriculumHours[pharmMode] =
                    d.pharmacyByCurriculumHours[pharmMode] || {};
                  const curHrBucket = d.pharmacyByCurriculumHours[pharmMode]![pharmHours] || {};
                  d.pharmacyByCurriculumHours[pharmMode]![pharmHours] = {
                    ...curHrBucket,
                    [sec]: {
                      ...(curHrBucket[sec] || {}),
                      [key]: val,
                    },
                  };
                  if (pharmMode === "Non-NEP" && pharmHours === "3h") {
                    (d[sec] as any)[key] = val;
                  }
                }
              });
            return (
            <div className="space-y-4">
              {renderDimensionToolbar({
                curr: pharmMode,
                setCurr: setPharmMode,
                lvl: pharmLevel,
                setLvl: setPharmLevel,
                hrs: pharmHours,
                setHrs: setPharmHours,
              })}

              <div>
                <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                  Pharmacy Practicals, Dissertation &amp; Viva (Per Student ₹ — {pharmMode} • {pharmHrsLabel})
                </h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "FY/SY/TY Prac & Oral (Int)", k: "practicalOralFySyTyInt" as const },
                    { label: "FY/SY/TY Prac & Oral (Ext)", k: "practicalOralFySyTyExt" as const },
                    { label: "Final Yr UG Prac & Oral (Int)", k: "practicalOralFinalUgInt" as const },
                    { label: "Final Yr UG Prac & Oral (Ext)", k: "practicalOralFinalUgExt" as const },
                    { label: "PG Prac & Orals (Int)", k: "practicalOralPgInt" as const },
                    { label: "PG Prac & Orals (Ext)", k: "practicalOralPgExt" as const },
                    { label: "M.Pharm Diss. & Viva (Int)", k: "dissertationAssessmentInt" as const },
                    { label: "M.Pharm Diss. & Viva (Ext)", k: "dissertationAssessmentExt" as const },
                    { label: "M.Pharm Thesis Viva (Int)", k: "mpharmThesisVivaInt" as const },
                    { label: "M.Pharm Thesis Viva (Ext)", k: "mpharmThesisVivaExt" as const },
                  ].map((f) => (
                    <div key={`${pharmMode}-${pharmHours}-${f.k}`} className="rounded-lg border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800/50">
                      <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">{f.label}</div>
                      <input
                        type="number"
                        min="0"
                        value={pla.pharmacy[f.k]}
                        onChange={(e) => setPlaField("pharmacy", f.k, numVal(e.target.value))}
                        className={`${numInputCls} mt-1 w-full`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                    Lab Support Staff (Per Day ₹ — {pharmMode} • {pharmHrsLabel})
                  </h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { label: "Expert Assistant", k: "expertAssistant" as const },
                      { label: "Laboratory Assistant", k: "laboratoryAssistant" as const },
                      { label: "Lab Attendant", k: "attendant" as const },
                      { label: "Lab Peon", k: "peon" as const },
                    ].map((f) => (
                      <div key={`${pharmMode}-${pharmHours}-${f.k}`} className="rounded-lg border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800/50">
                        <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">{f.label}</div>
                        <input
                          type="number"
                          min="0"
                          value={pla.labSupport[f.k]}
                          onChange={(e) => setPlaField("labSupport", f.k, numVal(e.target.value))}
                          className={`${numInputCls} mt-1 w-full`}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                    TA / DA &amp; Meeting Allowances (Per Day ₹ — {pharmMode} • {pharmHrsLabel})
                  </h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800/50">
                      <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">Local Travel (TA)</div>
                      <input
                        type="number"
                        min="0"
                        value={pla.allowances.localTravel}
                        onChange={(e) => setPlaField("allowances", "localTravel", numVal(e.target.value))}
                        className={`${numInputCls} mt-1 w-full`}
                      />
                    </div>
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800/50">
                      <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">Meeting Allowance</div>
                      <input
                        type="number"
                        min="0"
                        value={pla.allowances.meetingAllowance}
                        onChange={(e) => setPlaField("allowances", "meetingAllowance", numVal(e.target.value))}
                        className={`${numInputCls} mt-1 w-full`}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedCap((v) => !v)}
                    className="mt-2 text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {showAdvancedCap ? "Hide CAP Co-ordination & DEPDS Rates ▲" : "Show CAP Co-ordination & DEPDS Rates ▼"}
                  </button>
                  {showAdvancedCap && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {[
                        { label: "CAP Offline Director (/A/b)", k: "capOfflineDirector" as const },
                        { label: "CAP Offline Co-ord (/A/b)", k: "capOfflineCoordinator" as const },
                        { label: "CAP Online Director (/A/b)", k: "capOnlineDirector" as const },
                        { label: "DEPDS Printing (/exam)", k: "depdsPrinting" as const },
                      ].map((f) => (
                        <div key={`${pharmMode}-${pharmHours}-${f.k}`} className="rounded border border-gray-200 bg-white p-1.5 dark:border-gray-700 dark:bg-gray-800">
                          <div className="text-[9px] text-gray-500">{f.label}</div>
                          <input
                            type="number"
                            min="0"
                            step="0.05"
                            value={pla.allowances[f.k]}
                            onChange={(e) => setPlaField("allowances", f.k, numVal(e.target.value))}
                            className={`${numInputCls} mt-0.5 w-full`}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            );
          })()}

          {activeTab === "custom_roles" && (
            <div className="space-y-4">
              <div>
                <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-gray-800 dark:text-gray-200">
                  Add Flexible Teaching / Non-Teaching Role &amp; Rate
                </h4>
                <p className="mb-3 text-[11px] text-gray-500">
                  Any role added here appears automatically in the Billing table&apos;s <b>+ Roles</b> picker and on the staff member&apos;s claim form.
                </p>

                <div className="flex flex-wrap items-end gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-900/50 dark:bg-indigo-950/20">
                  <div className="min-w-[200px] flex-1">
                    <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">Role Name *</div>
                    <input
                      type="text"
                      value={newRoleLabel}
                      onChange={(e) => setNewRoleLabel(e.target.value)}
                      placeholder="e.g. Flying Squad / Store Keeper"
                      className="mt-1 h-8 w-full rounded-md border border-gray-300 bg-white px-2.5 text-xs font-semibold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                    />
                  </div>
                  <div className="w-32">
                    <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">Category</div>
                    <select
                      value={newRoleCategory}
                      onChange={(e) => setNewRoleCategory(e.target.value as "teaching" | "non_teaching")}
                      className="mt-1 h-8 w-full rounded-md border border-gray-300 bg-white px-2 text-xs font-bold text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                    >
                      <option value="teaching">Teaching</option>
                      <option value="non_teaching">Non-Teaching</option>
                    </select>
                  </div>
                  <div className="w-28">
                    <div className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">Unit</div>
                    <select
                      value={newRoleUnit}
                      onChange={(e) => setNewRoleUnit(e.target.value)}
                      className="mt-1 h-8 w-full rounded-md border border-gray-300 bg-white px-2 text-xs font-bold text-gray-800 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                    >
                      <option value="day">/ day</option>
                      <option value="session">/ session</option>
                      <option value="paper">/ paper</option>
                      <option value="A/b">/ A/b</option>
                      <option value="student">/ student</option>
                      <option value="exam">/ exam</option>
                    </select>
                  </div>
                  {curriculumOptions.map((curr) => (
                    <div key={curr} className="w-24">
                      <div className="truncate text-[10px] font-semibold text-gray-600 dark:text-gray-300" title={`${curr} (₹)`}>
                        {curr} (₹)
                      </div>
                      <input
                        type="number"
                        min="0"
                        value={newRoleRates[curr] ?? 0}
                        onChange={(e) =>
                          setNewRoleRates((prev) => ({
                            ...prev,
                            [curr]: numVal(e.target.value),
                          }))
                        }
                        className="mt-1 h-8 w-full rounded-md border border-gray-300 bg-white px-2 text-right text-xs font-bold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleAddCustomRole}
                    disabled={!newRoleLabel.trim()}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-40"
                  >
                    <Plus className="size-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {customRoles.length === 0 ? (
                <div className="rounded-lg border border-dashed border-gray-300 p-5 text-center text-xs text-gray-500 dark:border-gray-700">
                  No custom roles added yet. Use the form above to add Teaching or Non-Teaching roles and their rates.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-gray-200 text-[10px] uppercase text-gray-500 dark:border-gray-700">
                        <th className="py-2 pr-3">Role Name</th>
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Unit</th>
                        {curriculumOptions.map((curr) => (
                          <th key={curr} className="py-2 px-2 text-right">{curr} (₹)</th>
                        ))}
                        <th className="py-2 pl-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {customRoles.map((cr, idx) => (
                        <tr key={cr.id}>
                          <td className="py-2 pr-3 font-semibold text-gray-800 dark:text-gray-200">
                            {cr.label}
                          </td>
                          <td className="py-2 pr-3">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                cr.category === "teaching"
                                  ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                                  : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                              }`}
                            >
                              {cr.category === "teaching" ? "Teaching" : "Non-Teaching"}
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-[11px] text-gray-500">/ {cr.unit}</td>
                          {curriculumOptions.map((curr) => (
                            <td key={curr} className="py-1.5 px-2 text-right">
                              <input
                                type="number"
                                min="0"
                                value={getCustomRoleRate(cr, curr)}
                                onChange={(e) => {
                                  const nextVal = numVal(e.target.value);
                                  updateRules((d) => {
                                    if (d.customRoles?.[idx]) {
                                      const existing = d.customRoles[idx];
                                      const nextMap = { ...(existing.ratesByCurriculum || {}), [curr]: nextVal };
                                      d.customRoles[idx] = {
                                        ...existing,
                                        ratesByCurriculum: nextMap,
                                        ...(curr === "Non-NEP" ? { nonNepRate: nextVal } : {}),
                                        ...(curr === "NEP" ? { nepRate: nextVal } : {}),
                                      };
                                    }
                                  });
                                }}
                                className={numInputCls}
                              />
                            </td>
                          ))}
                          <td className="py-1.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                updateRules((d) => {
                                  d.customRoles = (d.customRoles || []).filter((x) => x.id !== cr.id);
                                })
                              }
                              className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Remove custom role"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default PdfPriceSetTabs;
