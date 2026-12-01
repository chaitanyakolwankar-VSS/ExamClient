import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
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
import Button from "../../../components/ui/button/Button";
import Switch from "../../../components/form/switch/Switch";
import Label from "../../../components/form/Label";
import {
  BillingService,
  DEFAULT_PRICE_SETS,
  DEFAULT_PDF_RULES,
  parsePdfRules,
  ensureValidGuid,
} from "../../../services/BillingService";
import type {
  BillingPriceSet,
  BillingRates,
  PdfPriceSetRules,
} from "../../../services/BillingService";
import PdfPriceSetTabs from "./PdfPriceSetTabs";
import type { PriceSetTabId } from "./PdfPriceSetTabs";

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

  const [activeTab, setActiveTab] = useState<PriceSetTabId>("supervision");

  // Active Price Set object
  const activeSet = useMemo(() => {
    return (
      priceSets.find((s) => s.id === activeSetId) ||
      priceSets[0] ||
      DEFAULT_PRICE_SETS[0]
    );
  }, [activeSetId, priceSets]);

  const activeRules = useMemo<PdfPriceSetRules>(
    () => parsePdfRules(activeSet.rulesJson),
    [activeSet.rulesJson]
  );

  const updatePdfRules = (mutator: (draft: PdfPriceSetRules) => void) => {
    const next = parsePdfRules(activeSet.rulesJson);
    mutator(next);
    setPriceSets((prev) =>
      prev.map((s) =>
        s.id === activeSet.id
          ? {
              ...s,
              rulesJson: JSON.stringify(next),
              seniorSupRate: next.conductByHours.senior_supervisor.threeHrs,
              juniorSupRate: next.conductByHours.junior_supervisor.threeHrs,
              theoryAssessmentRate: next.nonNep.ugAssessment.m100_3h,
              moderationRate: next.nonNep.ugModeration.m100_3h,
              travelAllowanceRate: next.allowances.localTravel,
              capAllowanceRate: next.nonNep.capAllowance,
            }
          : s
      )
    );
  };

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
      rulesJson: activeSet.rulesJson || JSON.stringify(activeRules),
    };

    const sanitizedSets = priceSets.map((s) =>
      s.id === sanitizedActiveSet.id ? sanitizedActiveSet : { ...s, name: s.name.trim() }
    );

    // Persist all sets to storage and backend API
    BillingService.savePriceSetToApi({ ...sanitizedActiveSet, collegeId });
    BillingService.savePriceSets(sanitizedSets, collegeId);

    // Apply single active set to all non-approved rows
    onApplyPriceSet(sanitizedActiveSet, "all");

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
          <p style="color:#059669;font-weight:bold;margin-top:6px;">✓ Applied to all ${totalCount} table rows.</p>
        </div>
      `,
      confirmButtonText: "Done",
      confirmButtonColor: "#4f46e5",
    });

    onClose();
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
        className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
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
                  Remuneration Rates &amp; Price Set
                </h2>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Configure remuneration rates and faculty pricing visibility.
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

        {/* Form Body */}
        <form onSubmit={handleSaveAndApply} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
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

            {/* PDF Circular No. 56788 Tabbed Rate Matrix */}
            <PdfPriceSetTabs
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              rules={activeRules}
              updateRules={updatePdfRules}
              activeSet={activeSet}
              updateBaseRate={updateActiveRate}
            />
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end border-t border-gray-200 bg-gray-50 px-6 py-4 dark:border-gray-800 dark:bg-gray-900/50">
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
      </div>
    </div>,
    document.body
  );
}
