import { useState, useMemo, useEffect } from "react";
import Swal from "sweetalert2";
import {
  Coins,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Trash2,
  X,
  Layers,
  HelpCircle,
} from "lucide-react";
import { Modal } from "../../../components/ui/modal";
import Button from "../../../components/ui/button/Button";
import Switch from "../../../components/form/switch/Switch";
import Label from "../../../components/form/Label";
import {
  BillingService,
  DEFAULT_PRICE_SETS,
  ensureValidGuid,
} from "../../../services/BillingService";
import type {
  BillingPriceSet,
  BillingRates,
} from "../../../services/BillingService";

interface Props {
  collegeId?: string;
  currentRates?: BillingRates;
  selectedCount?: number;
  totalCount?: number;
  onApplyPriceSet: (
    priceSet: BillingPriceSet,
    target: "all" | "selected" | "none"
  ) => void;
  onClose: () => void;
}

export default function BillingRatesModal({
  collegeId,
  selectedCount = 0,
  totalCount = 0,
  onApplyPriceSet,
  onClose,
}: Props) {
  // All Price Sets from Storage
  const [priceSets, setPriceSets] = useState<BillingPriceSet[]>(() =>
    BillingService.getPriceSets(collegeId)
  );

  // Sync with backend API on mount
  useEffect(() => {
    let isMounted = true;
    BillingService.fetchPriceSetsFromApi().then((sets) => {
      if (isMounted && sets && sets.length > 0) {
        setPriceSets(sets);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Currently active/editing set ID
  const [activeSetId, setActiveSetId] = useState<string>(() => {
    const list = BillingService.getPriceSets(collegeId);
    const def = list.find((s) => s.isDefault);
    return def ? def.id : list[0]?.id || "standard";
  });

  // Target application choice: "all" | "selected" | "none"
  const [targetScope, setTargetScope] = useState<"all" | "selected" | "none">(
    selectedCount > 0 ? "selected" : "all"
  );

  // Active Price Set object
  const activeSet = useMemo(() => {
    return (
      priceSets.find((s) => s.id === activeSetId) ||
      priceSets[0] ||
      DEFAULT_PRICE_SETS[0]
    );
  }, [activeSetId, priceSets]);

  // Handler to update fields on active set
  const updateActiveField = <K extends keyof BillingPriceSet>(
    key: K,
    val: BillingPriceSet[K]
  ) => {
    setPriceSets((prev) =>
      prev.map((s) => (s.id === activeSet.id ? { ...s, [key]: val } : s))
    );
  };

  const updateActiveRate = (key: keyof BillingRates, val: number) => {
    setPriceSets((prev) =>
      prev.map((s) =>
        s.id === activeSet.id ? { ...s, [key]: Math.max(0, val || 0) } : s
      )
    );
  };

  // Add a new price set
  const handleAddNewSet = () => {
    Swal.fire({
      title: "Create New Price Set",
      input: "text",
      inputLabel: "Price Set Name",
      inputPlaceholder: "e.g. Winter 2026 Special Examination Rates",
      showCancelButton: true,
      confirmButtonText: "Create Set",
      confirmButtonColor: "#4f46e5",
      inputValidator: (val) => {
        if (!val || !val.trim()) {
          return "Please enter a valid name for the price set.";
        }
      },
    }).then((res) => {
      if (res.isConfirmed && res.value) {
        const newId = ensureValidGuid();
        const newSet: BillingPriceSet = {
          ...activeSet,
          id: newId,
          name: res.value.trim(),
          description: "Custom Remuneration Rate Profile",
          isDefault: false,
          showPricingToStaff: true,
          createdAt: new Date().toISOString(),
        };
        const updated = [...priceSets, newSet];
        setPriceSets(updated);
        setActiveSetId(newId);
        BillingService.savePriceSetToApi({ ...newSet, collegeId });
        BillingService.savePriceSets(updated, collegeId);

        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: `Created price set "${newSet.name}"!`,
          showConfirmButton: false,
          timer: 1800,
        });
      }
    });
  };

  // Duplicate active price set
  const handleDuplicateSet = () => {
    const newId = ensureValidGuid();
    const duplicated: BillingPriceSet = {
      ...activeSet,
      id: newId,
      name: `${activeSet.name} (Copy)`,
      isDefault: false,
      createdAt: new Date().toISOString(),
    };
    const updated = [...priceSets, duplicated];
    setPriceSets(updated);
    setActiveSetId(newId);
    BillingService.savePriceSetToApi({ ...duplicated, collegeId });
    BillingService.savePriceSets(updated, collegeId);

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: `Duplicated "${activeSet.name}"!`,
      showConfirmButton: false,
      timer: 1600,
    });
  };

  // Delete active price set
  const handleDeleteSet = () => {
    if (priceSets.length <= 1) {
      Swal.fire({
        icon: "warning",
        title: "Cannot Delete",
        text: "You must have at least one Price Set configured.",
      });
      return;
    }

    Swal.fire({
      title: `Delete "${activeSet.name}"?`,
      text: "This price set profile will be permanently removed.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, Delete",
      confirmButtonColor: "#dc2626",
      cancelButtonText: "Cancel",
    }).then((res) => {
      if (res.isConfirmed) {
        BillingService.deletePriceSetFromApi(activeSet.id);
        const updated = BillingService.deletePriceSet(activeSet.id, collegeId);
        setPriceSets(updated);
        const nextSet = updated.find((s) => s.isDefault) || updated[0];
        setActiveSetId(nextSet.id);

        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "info",
          title: "Price set deleted.",
          showConfirmButton: false,
          timer: 1600,
        });
      }
    });
  };

  // Mark as Default
  const handleSetAsDefault = () => {
    const defaultObj = { ...activeSet, isDefault: true, collegeId };
    const updated = priceSets.map((s) => ({
      ...s,
      isDefault: s.id === activeSet.id,
    }));
    setPriceSets(updated);
    BillingService.savePriceSetToApi(defaultObj);
    BillingService.savePriceSets(updated, collegeId);

    // Immediately inform parent Billing component so UI reflects default change without refresh
    onApplyPriceSet(defaultObj, "all");

    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: `"${activeSet.name}" set as default!`,
      showConfirmButton: false,
      timer: 1600,
    });
  };

  // Reset all to system defaults
  const handleResetAllDefaults = () => {
    Swal.fire({
      title: "Reset All Price Sets to Defaults?",
      text: "This will restore standard university pricing templates and default visibility settings.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, Reset All",
      confirmButtonColor: "#f59e0b",
      cancelButtonText: "Cancel",
    }).then((res) => {
      if (res.isConfirmed) {
        const defaults = BillingService.resetPriceSets(collegeId);
        setPriceSets(defaults);
        setActiveSetId(defaults[0].id);
        onApplyPriceSet(defaults[0], "none");

        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "info",
          title: "Restored system default price sets!",
          showConfirmButton: false,
          timer: 1600,
        });
      }
    });
  };

  // Save & Apply
  const handleSaveAndApply = (e?: React.FormEvent) => {
    e?.preventDefault();

    if (!activeSet.name || !activeSet.name.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Price Set Name Required",
        text: "Please enter a valid, non-empty name for the price set before saving.",
        confirmButtonColor: "#4f46e5",
      });
      return;
    }

    const invalidSet = priceSets.find((s) => !s.name || !s.name.trim());
    if (invalidSet) {
      Swal.fire({
        icon: "warning",
        title: "Invalid Price Set Name",
        text: "One or more price sets have an empty name. Please provide valid names for all price sets.",
        confirmButtonColor: "#4f46e5",
      });
      return;
    }

    // Sanitize rates so no negative or NaN values exist
    const sanitizedActiveSet: BillingPriceSet = {
      ...activeSet,
      name:
        activeSet.name.trim().toLowerCase() === "remuneration rates"
          ? "Standard University Rates"
          : activeSet.name.trim(),
      seniorSupRate: Math.max(0, Number(activeSet.seniorSupRate) || 0),
      juniorSupRate: Math.max(0, Number(activeSet.juniorSupRate) || 0),
      theoryAssessmentRate: Math.max(0, Number(activeSet.theoryAssessmentRate) || 0),
      moderationRate: Math.max(0, Number(activeSet.moderationRate) || 0),
      twRate: Math.max(0, Number(activeSet.twRate) || 0),
      practicalRate: Math.max(0, Number(activeSet.practicalRate ?? activeSet.owpRate) || 0),
      oralRate: Math.max(0, Number(activeSet.oralRate ?? activeSet.owpRate) || 0),
      owpRate: Math.max(0, Number(activeSet.owpRate ?? activeSet.practicalRate) || 0),
      projectOralRate: Math.max(0, Number(activeSet.projectOralRate) || 0),
      meRate: Math.max(0, Number(activeSet.meRate) || 0),
      ttRate: Math.max(0, Number(activeSet.ttRate) || 0),
      travelAllowanceRate: Math.max(0, Number(activeSet.travelAllowanceRate) || 0),
      capAllowanceRate: Math.max(0, Number(activeSet.capAllowanceRate) || 0),
    };

    const sanitizedSets = priceSets.map((s) =>
      s.id === sanitizedActiveSet.id ? sanitizedActiveSet : { ...s, name: s.name.trim() }
    );

    // Persist all sets to storage and backend API
    BillingService.savePriceSetToApi({ ...sanitizedActiveSet, collegeId });
    BillingService.savePriceSets(sanitizedSets, collegeId);

    // Apply active set to parent table according to targetScope
    onApplyPriceSet(sanitizedActiveSet, targetScope);

    Swal.fire({
      icon: "success",
      title: "Pricing Settings Saved!",
      html: `
        <div style="font-size: 13px; text-align: left; line-height: 1.6;">
          <p>Active Price Set: <b>${sanitizedActiveSet.name}</b></p>
          <p style="margin: 4px 0;">Faculty Pricing Visibility: <b>${
            sanitizedActiveSet.showPricingToStaff
              ? "Visible (Full Rates & Calculated Totals)"
              : "Hidden (Faculty Only Enters Days/Duties)"
          }</b></p>
          <ul style="margin: 6px 0; padding-left: 18px; color: #475569;">
            <li>Senior Supervision: ₹ ${sanitizedActiveSet.seniorSupRate} / day</li>
            <li>Junior Supervision: ₹ ${sanitizedActiveSet.juniorSupRate} / session</li>
            <li>Theory Assessment: ₹ ${sanitizedActiveSet.theoryAssessmentRate} / book</li>
            <li>Paper Moderation: ₹ ${sanitizedActiveSet.moderationRate} / paper</li>
            <li>Practical Exam: ₹ ${sanitizedActiveSet.practicalRate ?? sanitizedActiveSet.owpRate} / student</li>
            <li>Oral Exam: ₹ ${sanitizedActiveSet.oralRate ?? sanitizedActiveSet.owpRate} / student</li>
            <li>Project Oral: ₹ ${sanitizedActiveSet.projectOralRate ?? 25} / student</li>
            <li>Remuneration for M.E.: ₹ ${sanitizedActiveSet.meRate ?? 100} / candidate</li>
            <li>Term Work (TW): ₹ ${sanitizedActiveSet.twRate} / student</li>
            <li>Term Test (IA): ₹ ${sanitizedActiveSet.ttRate} / paper</li>
          </ul>
          ${
            targetScope === "all"
              ? `<p style="color:#059669;font-weight:bold;margin-top:6px;">✓ Applied to all ${totalCount} table rows.</p>`
              : targetScope === "selected"
              ? `<p style="color:#059669;font-weight:bold;margin-top:6px;">✓ Applied to ${selectedCount} selected table row(s).</p>`
              : '<p style="color:#4f46e5;font-weight:bold;margin-top:6px;">✓ Saved template for individual assignments.</p>'
          }
        </div>
      `,
      confirmButtonText: "Done",
      confirmButtonColor: "#4f46e5",
    });

    onClose();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      showCloseButton={false}
      containerClassName="items-center justify-center p-4 sm:p-6 overflow-hidden"
      className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col p-0 shadow-2xl"
    >
      <div className="flex flex-col h-full max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950 dark:text-brand-300">
              <Settings className="size-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
                  Remuneration Rates & Price Sets
                </h2>
                <span className="rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                  {priceSets.length} Sets Available
                </span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Configure rate templates, bulk or individual assignments, and faculty pricing visibility.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Price Set Selector Tab Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50/60 px-6 py-3 dark:border-gray-800 dark:bg-white/[0.02]">
          <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
            {priceSets.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSetId(s.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                  activeSet.id === s.id
                    ? "bg-brand-500 text-white shadow-theme-xs"
                    : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300"
                }`}
              >
                <Layers className="size-3.5" />
                <span>{s.name?.trim().toLowerCase() === "remuneration rates" ? "Standard University Rates" : s.name}</span>
                {s.isDefault && (
                  <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    Default
                  </span>
                )}
                {!s.showPricingToStaff && (
                  <span title="Pricing hidden from faculty">
                    <EyeOff className="size-3 text-red-300" />
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {/* New Price Set */}
            <Button
              size="sm"
              variant="outline"
              onClick={handleAddNewSet}
              className="h-8 !py-1 !px-2.5 !text-xs border-dashed"
              startIcon={<Plus className="size-3.5" />}
            >
              New Set
            </Button>

            {/* Duplicate */}
            <button
              type="button"
              onClick={handleDuplicateSet}
              title="Duplicate this Price Set"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-600 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
            >
              <Copy className="size-3.5" />
            </button>

            {/* Delete */}
            <button
              type="button"
              onClick={handleDeleteSet}
              title="Delete this Price Set"
              disabled={priceSets.length <= 1}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:opacity-40 dark:border-red-900/50 dark:bg-gray-800 dark:text-red-400"
            >
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSaveAndApply} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
            {/* Set Name, Description & Default Star */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Price Set Name: <span className="text-rose-500">*</span>
                </Label>
                <input
                  type="text"
                  required
                  value={activeSet.name}
                  onChange={(e) => updateActiveField("name", e.target.value)}
                  placeholder="e.g. Standard University Rates"
                  className={`h-11 w-full rounded-lg border bg-white px-3.5 text-sm font-semibold shadow-theme-xs outline-none transition-colors dark:bg-gray-800 dark:text-white ${
                    !activeSet.name.trim()
                      ? "border-rose-400 text-rose-900 focus:border-rose-500 focus:ring-3 focus:ring-rose-500/20 dark:border-rose-600 dark:text-rose-200"
                      : "border-gray-300 text-gray-900 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700"
                  }`}
                />
                {!activeSet.name.trim() && (
                  <p className="mt-1 text-[11px] font-medium text-rose-500">
                    Price set name is required and cannot be empty.
                  </p>
                )}
              </div>

              <div>
                <Label className="text-[11px] font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Default Set:
                </Label>
                <div className="flex items-center">
                  {activeSet.isDefault ? (
                    <span className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-3.5 text-xs font-bold text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300">
                      <CheckCircle2 className="size-4 text-emerald-600" />
                      <span>Default Set</span>
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-11 !px-3.5 !text-xs font-semibold"
                      onClick={handleSetAsDefault}
                      startIcon={<CheckCircle2 className="size-3.5 text-gray-400" />}
                    >
                      Make Default
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* CRITICAL TOGGLE: SHOW / HIDE PRICING & MULTIPLES TO STAFF      */}
            {/* ============================================================== */}
            <div
              className={`rounded-2xl border p-4 transition-all ${
                activeSet.showPricingToStaff
                  ? "border-emerald-300 bg-emerald-50/60 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                  : "border-amber-300 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/20"
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex size-9 items-center justify-center rounded-xl ${
                      activeSet.showPricingToStaff
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300"
                    }`}
                  >
                    {activeSet.showPricingToStaff ? (
                      <Eye className="size-5" />
                    ) : (
                      <EyeOff className="size-5" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-white">
                      Faculty Pricing & Multiplied Totals Visibility
                    </h3>
                    <p className="mt-0.5 text-[11px] text-gray-600 dark:text-gray-400">
                      {activeSet.showPricingToStaff ? (
                        <span className="font-medium text-emerald-800 dark:text-emerald-300">
                          ✓ Faculty sees section rates (e.g. ₹250/day), multiplied duty totals, and estimated grand total money on their claim form.
                        </span>
                      ) : (
                        <span className="font-medium text-amber-800 dark:text-amber-300">
                          Faculty ONLY enters their number of days, sessions & attendances. All rates, multiplications, and rupee amounts remain completely hidden.
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* The Toggle Switch */}
                <Switch
                  checked={activeSet.showPricingToStaff}
                  onChange={(checked) =>
                    updateActiveField("showPricingToStaff", checked)
                  }
                  color="blue"
                />
              </div>
            </div>

            {/* 1. Exam Supervision Duties */}
            <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-[11px]">
                  1. Exam Supervision Duties
                </span>
                <span className="text-[11px] text-gray-400">Senior Conductor & Invigilation</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block font-semibold text-gray-700 dark:text-gray-300">
                    Senior Supervision Rate
                  </label>
                  <p className="text-[10px] text-gray-400">Chief Conductor / Sr. Supervisor</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.seniorSupRate ?? 250}
                      onChange={(e) => updateActiveRate("seniorSupRate", Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">/ day</span>
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block font-semibold text-gray-700 dark:text-gray-300">
                    Junior Supervision Rate
                  </label>
                  <p className="text-[10px] text-gray-400">Junior Supervisor / Invigilator / Reliever</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.juniorSupRate ?? 150}
                      onChange={(e) => updateActiveRate("juniorSupRate", Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">/ session</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Paper Assessment & Moderation */}
            <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-[11px]">
                  2. Assessment & Moderation
                </span>
                <span className="text-[11px] text-gray-400">Theory Papers & Books</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block font-semibold text-gray-700 dark:text-gray-300">
                    Theory Paper Assessment Rate
                  </label>
                  <p className="text-[10px] text-gray-400">Per evaluated answer book</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.theoryAssessmentRate ?? 16}
                      onChange={(e) => updateActiveRate("theoryAssessmentRate", Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">/ book</span>
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block font-semibold text-gray-700 dark:text-gray-300">
                    Paper Moderation Rate
                  </label>
                  <p className="text-[10px] text-gray-400">Per moderated paper</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.moderationRate ?? 20}
                      onChange={(e) => updateActiveRate("moderationRate", Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">/ paper</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Practicals, Term Work & Tests */}
            <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-[11px]">
                  3. Practicals, Term Work & IA
                </span>
                <span className="text-[11px] text-gray-400">Per Student / Candidate Evaluated</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block text-xs font-bold text-gray-800 dark:text-gray-200">
                    Term Work (TW)
                  </label>
                  <p className="text-[10px] text-gray-400">Journal / Assignment</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.twRate ?? 6}
                      onChange={(e) => updateActiveRate("twRate", Number(e.target.value))}
                      className="flex-1 min-w-[80px] rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">/ student</span>
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block text-xs font-bold text-gray-800 dark:text-gray-200">
                    Practical Exam
                  </label>
                  <p className="text-[10px] text-gray-400">Lab Experiment Exam</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.practicalRate ?? activeSet.owpRate ?? 10}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateActiveRate("practicalRate" as any, val);
                        updateActiveRate("owpRate", val);
                      }}
                      className="flex-1 min-w-[80px] rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">/ student</span>
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block text-xs font-bold text-gray-800 dark:text-gray-200">
                    Oral Exam
                  </label>
                  <p className="text-[10px] text-gray-400">Viva-Voce / Oral Exam</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.oralRate ?? activeSet.owpRate ?? 10}
                      onChange={(e) => updateActiveRate("oralRate" as any, Number(e.target.value))}
                      className="flex-1 min-w-[80px] rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">/ student</span>
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block text-xs font-bold text-gray-800 dark:text-gray-200">
                    Project Oral
                  </label>
                  <p className="text-[10px] text-gray-400">Final Project / Seminar</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.projectOralRate ?? 25}
                      onChange={(e) => updateActiveRate("projectOralRate" as any, Number(e.target.value))}
                      className="flex-1 min-w-[80px] rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">/ student</span>
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block text-xs font-bold text-gray-800 dark:text-gray-200">
                    Remun for M.E.
                  </label>
                  <p className="text-[10px] text-gray-400">PG Thesis / Viva-Voce</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.meRate ?? 100}
                      onChange={(e) => updateActiveRate("meRate" as any, Number(e.target.value))}
                      className="flex-1 min-w-[80px] rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">/ candidate</span>
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3.5 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block text-xs font-bold text-gray-800 dark:text-gray-200">
                    Term Test (IA)
                  </label>
                  <p className="text-[10px] text-gray-400">Internal Unit Test</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.ttRate ?? 4}
                      onChange={(e) => updateActiveRate("ttRate", Number(e.target.value))}
                      className="flex-1 min-w-[80px] rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">/ paper</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Travel & CAP Allowances */}
            <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-bold text-gray-900 dark:text-white uppercase tracking-wider text-[11px]">
                  4. Allowances (External & Visiting Faculty)
                </span>
                <span className="text-[11px] text-gray-400">Daily Conveyance & CAP</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block font-semibold text-gray-700 dark:text-gray-300">
                    Travel Allowance (TA)
                  </label>
                  <p className="text-[10px] text-gray-400">Daily travel conveyance</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.travelAllowanceRate ?? 200}
                      onChange={(e) => updateActiveRate("travelAllowanceRate", Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">/ day</span>
                  </div>
                </div>

                <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-700 dark:bg-gray-800/50">
                  <label className="block font-semibold text-gray-700 dark:text-gray-300">
                    CAP Allowance Rate
                  </label>
                  <p className="text-[10px] text-gray-400">Central Assessment Program daily allowance</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={activeSet.capAllowanceRate ?? 175}
                      onChange={(e) => updateActiveRate("capAllowanceRate", Number(e.target.value))}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-bold text-gray-900 outline-none focus:border-indigo-500 dark:border-gray-600 dark:bg-gray-800 dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">/ day</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Scope of Application Options */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <span className="font-bold text-indigo-950 dark:text-indigo-200 text-xs">
                Apply This Price Set To Table Rows:
              </span>
              <div className="mt-2 flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-gray-800 dark:text-gray-200">
                  <input
                    type="radio"
                    name="targetScope"
                    value="all"
                    checked={targetScope === "all"}
                    onChange={() => setTargetScope("all")}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>All Current Table Rows ({totalCount} faculty)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-medium text-gray-800 dark:text-gray-200">
                  <input
                    type="radio"
                    name="targetScope"
                    value="selected"
                    checked={targetScope === "selected"}
                    onChange={() => setTargetScope("selected")}
                    disabled={selectedCount === 0}
                    className="text-indigo-600 focus:ring-indigo-500 disabled:opacity-40"
                  />
                  <span>
                    Selected Rows Only ({selectedCount} selected)
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer font-medium text-gray-800 dark:text-gray-200">
                  <input
                    type="radio"
                    name="targetScope"
                    value="none"
                    checked={targetScope === "none"}
                    onChange={() => setTargetScope("none")}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Only Save Changes (Assign to individuals manually)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-6 py-4 dark:border-gray-800 dark:bg-gray-900/50">
            <Button
              size="sm"
              variant="outline"
              className="text-amber-800 border-amber-300 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400 !px-3 !py-1.5 !text-xs"
              onClick={handleResetAllDefaults}
              startIcon={<RotateCcw className="size-3.5" />}
            >
              Reset All to Defaults
            </Button>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="!px-4 !py-2 !text-xs font-medium"
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                className="!px-4 !py-2 !text-xs font-medium"
                onClick={() => handleSaveAndApply()}
                startIcon={<Save className="size-3.5" />}
              >
                Save & Apply Price Set
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
