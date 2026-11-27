import { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import { Loader2, Plus, Save, Trash2, Lock } from "lucide-react";
import PageMeta from "../../../components/common/PageMeta";
import ComponentCard from "../../../components/common/ComponentCard";
import Select from "../../../components/form/Select";
import Input from "../../../components/form/input/InputField";
import Checkbox from "../../../components/form/input/Checkbox";
import Button from "../../../components/ui/button/Button";
import Alert from "../../../components/ui/alert/Alert";
import { toAcademicYearOptions, toCourseOptions, useAcademicYear, useCourses } from "../../../data";
import { ExamFeesService, examFeesErrorMessage } from "../../../services/ExamFeesService";
import type {
  ExamFeeExamDto,
  ExamFeeInput,
  ExamFeePreviewRow,
  ExamFeeView,
  FormWordingView,
} from "../../../services/ExamFeesService";

type Notice = { variant: "success" | "error" | "warning" | "info"; message: string };

interface RateRow {
  category: string;
  isExempt: boolean;
  perSubject: string;
  fixed: string;
}

interface FormState {
  opensAt: string;
  closeDate: string;
  closeTime: string;
  perSubject: string;
  maxSubject: string;
  fixedFee: string;
  fixedLabel: string;
  lateOn: boolean;
  lateFrom: string;
  lateFee: string;
  notes: string;
  rates: RateRow[];
}

const DEFAULT_CLOSE_TIME = "23:59";

const blankForm = (): FormState => ({
  opensAt: "",
  closeDate: "",
  closeTime: DEFAULT_CLOSE_TIME,
  perSubject: "",
  maxSubject: "",
  fixedFee: "",
  fixedLabel: "",
  lateOn: false,
  lateFrom: "",
  lateFee: "",
  notes: "",
  rates: [],
});

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** UTC ISO string from the API -> value for a datetime-local input, in the browser's time zone. */
const toLocalInput = (iso: string | null): string => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${localDate(d)}T${localTime(d)}`;
};
/** datetime-local value -> ISO string with offset (UTC), or null when empty/invalid. */
const toIso = (local: string): string | null => {
  if (!local) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const num = (s: string): number => {
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const optNum = (s: string): number | null => (s.trim() === "" || !Number.isFinite(Number(s)) ? null : Number(s));

const rupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

const viewToForm = (v: ExamFeeView): FormState => {
  const closes = v.closesAt ? new Date(v.closesAt) : null;
  const closesValid = closes !== null && !Number.isNaN(closes.getTime());
  return {
    opensAt: toLocalInput(v.opensAt),
    closeDate: closes && closesValid ? localDate(closes) : "",
    closeTime: closes && closesValid ? localTime(closes) : DEFAULT_CLOSE_TIME,
    perSubject: !v.exists || v.perSubjectFee === null ? "" : String(v.perSubjectFee),
    maxSubject: v.maxSubjectFee === null ? "" : String(v.maxSubjectFee),
    fixedFee: v.fixedFee ? String(v.fixedFee) : "",
    fixedLabel: v.fixedFeeLabel ?? "",
    lateOn: !!v.lateFeeFrom,
    lateFrom: toLocalInput(v.lateFeeFrom),
    lateFee: v.lateFee ? String(v.lateFee) : "",
    notes: v.notes ?? "",
    rates: v.categoryRates.map((r) => ({
      category: r.category,
      isExempt: r.isExempt,
      perSubject: r.perSubjectFee === null ? "" : String(r.perSubjectFee),
      fixed: r.fixedFee === null ? "" : String(r.fixedFee),
    })),
  };
};

/** The request body for the current inputs, or null while the closing date is missing. */
const formToInput = (f: FormState): ExamFeeInput | null => {
  if (!f.closeDate) return null;
  const closesAt = toIso(`${f.closeDate}T${f.closeTime || DEFAULT_CLOSE_TIME}`);
  if (!closesAt) return null;
  const lateOn = f.lateOn && !!f.lateFrom;
  return {
    opensAt: toIso(f.opensAt),
    closesAt,
    perSubjectFee: num(f.perSubject),
    maxSubjectFee: optNum(f.maxSubject),
    fixedFee: num(f.fixedFee),
    fixedFeeLabel: f.fixedLabel.trim() || null,
    lateFeeFrom: lateOn ? toIso(f.lateFrom) : null,
    lateFee: lateOn ? num(f.lateFee) : 0,
    notes: f.notes.trim() || null,
    categoryRates: f.rates
      .filter((r) => r.category.trim() !== "")
      .map((r) => ({
        category: r.category.trim(),
        isExempt: r.isExempt,
        perSubjectFee: r.isExempt ? null : optNum(r.perSubject),
        fixedFee: r.isExempt ? null : optNum(r.fixed),
      })),
  };
};

const StepHeading = ({ n, title }: { n: number; title: string }) => (
  <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
    <span className="flex size-6 items-center justify-center rounded-full bg-brand-500 text-xs text-white">{n}</span>
    {title}
  </h4>
);

const kindBadge: Record<string, string> = {
  ATKT: "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400",
  REEXAM: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400",
  REVAL: "bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-400",
};

const HEAD = "px-3 py-2 text-left text-xs font-medium uppercase text-gray-500 dark:text-gray-400";
const CELL = "px-3 py-2 text-sm text-gray-700 dark:text-gray-300";
const DATE_INPUT =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const LABEL = "mb-1 block text-xs text-gray-500 dark:text-gray-400";

export default function ExamFees() {
  const { ayid, setAcademicYear, years } = useAcademicYear();
  const courses = useCourses();
  const courseOptions = useMemo(() => toCourseOptions(courses.data), [courses.data]);
  const yearOptions = useMemo(() => toAcademicYearOptions(years), [years]);

  const [courseId, setCourseId] = useState("");
  const [exams, setExams] = useState<ExamFeeExamDto[]>([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [view, setView] = useState<ExamFeeView | null>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [preview, setPreview] = useState<ExamFeePreviewRow[] | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Application form wording (college-wide)
  const [wording, setWording] = useState<FormWordingView | null>(null);
  const [declaration, setDeclaration] = useState("");
  const [formNote, setFormNote] = useState("");
  const [noNote, setNoNote] = useState(false);
  const [wordingBusy, setWordingBusy] = useState(false);
  const [wordingNotice, setWordingNotice] = useState<Notice | null>(null);

  const applyWording = useCallback((w: FormWordingView) => {
    setWording(w);
    setDeclaration(w.declarationIsDefault ? "" : w.declaration);
    setFormNote(w.note === null || w.noteIsDefault ? "" : w.note);
    setNoNote(w.note === null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    ExamFeesService.formWording()
      .then((w) => {
        if (!cancelled) applyWording(w);
      })
      .catch((err) => {
        if (!cancelled) setWordingNotice({ variant: "error", message: examFeesErrorMessage(err, "The form wording could not be loaded.") });
      });
    return () => {
      cancelled = true;
    };
  }, [applyWording]);

  const saveWording = async () => {
    setWordingBusy(true);
    setWordingNotice(null);
    try {
      const w = await ExamFeesService.saveFormWording({
        declaration: declaration.trim() || undefined,
        note: noNote ? undefined : formNote.trim() || undefined,
        noNote,
      });
      applyWording(w);
      setWordingNotice({ variant: "success", message: "Form wording saved." });
    } catch (err) {
      setWordingNotice({ variant: "error", message: examFeesErrorMessage(err, "The form wording could not be saved.") });
    } finally {
      setWordingBusy(false);
    }
  };

  const loadExams = useCallback(async (course: string, year: string) => {
    setLoadingExams(true);
    try {
      setExams(await ExamFeesService.exams(course, year));
    } catch (err) {
      setExams([]);
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The exams could not be loaded.") });
    } finally {
      setLoadingExams(false);
    }
  }, []);

  useEffect(() => {
    if (!courseId || !ayid) return;
    void loadExams(courseId, ayid);
  }, [courseId, ayid, loadExams]);

  const resetSelection = () => {
    setSelectedId("");
    setView(null);
    setForm(blankForm());
    setPreview(null);
    setPreviewError("");
  };

  const pickExam = async (examId: string) => {
    setSelectedId(examId);
    setView(null);
    setPreview(null);
    setPreviewError("");
    setNotice(null);
    try {
      const v = await ExamFeesService.get(examId);
      setView(v);
      setForm(viewToForm(v));
    } catch (err) {
      setSelectedId("");
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The fees could not be loaded.") });
    }
  };

  const input = useMemo(() => formToInput(form), [form]);

  useEffect(() => {
    if (!selectedId || !view || !input) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      ExamFeesService.preview(selectedId, input)
        .then((rows) => {
          if (cancelled) return;
          setPreview(rows);
          setPreviewError("");
        })
        .catch((err) => {
          if (cancelled) return;
          setPreview(null);
          setPreviewError(examFeesErrorMessage(err, "The preview could not be worked out."));
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [selectedId, view, input]);

  const save = async () => {
    if (!view || !input) {
      setNotice({ variant: "error", message: "Set the closing date first." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const v = await ExamFeesService.save(view.examId, input);
      setView(v);
      setForm(viewToForm(v));
      setNotice({ variant: "success", message: "Fees saved." });
      if (courseId && ayid) await loadExams(courseId, ayid);
    } catch (err) {
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The fees could not be saved.") });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!view) return;
    const ok = await Swal.fire({
      icon: "warning",
      title: "Remove the fees for this exam?",
      text: "Students will no longer be able to apply and pay for it.",
      showCancelButton: true,
      confirmButtonText: "Remove fees",
    });
    if (!ok.isConfirmed) return;
    setBusy(true);
    setNotice(null);
    try {
      await ExamFeesService.remove(view.examId);
      resetSelection();
      setNotice({ variant: "info", message: "Fees removed." });
      if (courseId && ayid) await loadExams(courseId, ayid);
    } catch (err) {
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The fees could not be removed.") });
    } finally {
      setBusy(false);
    }
  };

  const setRate = (i: number, patch: Partial<RateRow>) =>
    setForm((f) => ({ ...f, rates: f.rates.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));

  const locked = view?.amountsLocked ?? false;
  const isReval = view?.kind === "REVAL";
  const unit = isReval ? "paper" : "subject";
  const plural = (n: number) => `${n} ${unit}${n === 1 ? "" : "s"}`;

  return (
    <>
      <PageMeta title="Exam Fees" description="Set the fees and dates for ATKT, re-exam and revaluation applications" />
      <ComponentCard title="Exam Fees" desc="Fees and dates students see when they apply for an A.T.K.T, Re-Exam or Revaluation.">
        {notice && <Alert variant={notice.variant} title="Exam Fees" message={notice.message} onClose={() => setNotice(null)} />}

        <section>
          <StepHeading n={1} title="Choose the exam" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              label="Course"
              placeholder="Select Course"
              options={courseOptions}
              value={courseId}
              onChange={(v) => {
                setCourseId(v);
                setExams([]);
                resetSelection();
              }}
            />
            <Select
              label="Academic Year"
              placeholder="Select Academic Year"
              options={yearOptions}
              value={ayid ?? ""}
              onChange={(v) => {
                const y = years.find((x) => x.ayid === v);
                if (y) setAcademicYear(y.shortDuration);
                setExams([]);
                resetSelection();
              }}
            />
          </div>
          {courseId && ayid && (
            <div className="mt-4 space-y-2">
              {loadingExams ? (
                <p className="flex items-center gap-2 text-sm text-gray-500">
                  <Loader2 className="size-4 animate-spin" /> Loading exams…
                </p>
              ) : exams.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No active A.T.K.T, Re-Exam or Revaluation exams for this class. Create one in Exam Master.
                </p>
              ) : (
                exams.map((e) => (
                  <button
                    key={e.examId}
                    type="button"
                    onClick={() => void pickExam(e.examId)}
                    className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-left text-sm transition ${
                      e.examId === selectedId
                        ? "border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-500/10"
                        : "border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-medium text-gray-800 dark:text-white/90">{e.examName}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${kindBadge[e.kind] ?? kindBadge.ATKT}`}>{e.kindLabel}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-4 text-xs text-gray-500 dark:text-gray-400">
                      <span>{e.hasSetup ? `Fees set · closes ${formatDate(e.closesAt)}` : "Not set"}</span>
                      <span>
                        {e.applications} applied · {e.paid} paid
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </section>

        {view && (
          <section className="border-t border-gray-100 pt-5 dark:border-gray-800">
            <StepHeading n={2} title={`Fees and dates · ${view.examName}`} />
            {locked && (
              <div className="mb-4">
                <Alert
                  variant="info"
                  title="Amounts locked"
                  message={`${view.paid} student(s) have paid at these fees. You can change the dates and notes; the amounts are locked.`}
                />
              </div>
            )}
            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className={LABEL}>Applications open (optional)</label>
                <input type="datetime-local" className={DATE_INPUT} value={form.opensAt} onChange={(e) => setForm({ ...form, opensAt: e.target.value })} />
              </div>
              <div>
                <label className={LABEL}>Applications close</label>
                <input type="date" className={DATE_INPUT} value={form.closeDate} onChange={(e) => setForm({ ...form, closeDate: e.target.value })} />
              </div>
              <div>
                <label className={LABEL}>Closing time</label>
                <input type="time" className={DATE_INPUT} value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Input label={isReval ? "Fee per paper" : "Fee per subject"} type="number" min="0" disabled={locked} value={form.perSubject} onChange={(e) => setForm({ ...form, perSubject: e.target.value })} />
              <Input label="At most, for all subjects" type="number" min="0" disabled={locked} value={form.maxSubject} onChange={(e) => setForm({ ...form, maxSubject: e.target.value })} />
              <Input label="Fixed fee" type="number" min="0" disabled={locked} value={form.fixedFee} onChange={(e) => setForm({ ...form, fixedFee: e.target.value })} />
              <Input label="Name of the fixed fee" placeholder="Statement of marks" maxLength={100} disabled={locked} value={form.fixedLabel} onChange={(e) => setForm({ ...form, fixedLabel: e.target.value })} />
            </div>

            <div className="mt-5 space-y-4">
              <Checkbox label="Add a late fee" checked={form.lateOn} onChange={(v) => setForm({ ...form, lateOn: v })} disabled={locked} />
              {form.lateOn && (
                <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className={LABEL}>Late fee from</label>
                    {/* A date, so it stays editable when the amounts are locked (the API allows moving it). */}
                    <input type="datetime-local" className={DATE_INPUT} value={form.lateFrom} onChange={(e) => setForm({ ...form, lateFrom: e.target.value })} />
                  </div>
                  <Input label="Late fee" type="number" min="0" disabled={locked} value={form.lateFee} onChange={(e) => setForm({ ...form, lateFee: e.target.value })} />
                </div>
              )}
            </div>

            <div className="mt-5">
              <label className={LABEL}>Note for students</label>
              <textarea
                rows={2}
                maxLength={1000}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <h5 className="text-sm font-medium text-gray-800 dark:text-white/90">Different fee for a category</h5>
                <Button variant="outline" size="sm" disabled={locked} onClick={() => setForm({ ...form, rates: [...form.rates, { category: "", isExempt: false, perSubject: "", fixed: "" }] })} startIcon={<Plus className="size-4" />}>
                  Add category
                </Button>
              </div>
              {form.rates.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
                  <datalist id="exam-fee-categories">
                    {view.knownCategories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                  <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                    <thead>
                      <tr>
                        <th className={HEAD}>Category</th>
                        <th className={HEAD}>No fee</th>
                        <th className={HEAD}>Fee per {unit}</th>
                        <th className={HEAD}>Fixed fee</th>
                        <th className={HEAD}></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {form.rates.map((r, i) => (
                        <tr key={i}>
                          <td className={CELL}>
                            <input list="exam-fee-categories" className={DATE_INPUT} disabled={locked} value={r.category} onChange={(e) => setRate(i, { category: e.target.value })} />
                          </td>
                          <td className={CELL}>
                            <Checkbox checked={r.isExempt} disabled={locked} onChange={(v) => setRate(i, { isExempt: v })} />
                          </td>
                          <td className={CELL}>
                            <input type="number" min="0" placeholder="Same as above" className={DATE_INPUT} disabled={locked || r.isExempt} value={r.perSubject} onChange={(e) => setRate(i, { perSubject: e.target.value })} />
                          </td>
                          <td className={CELL}>
                            <input type="number" min="0" placeholder="Same as above" className={DATE_INPUT} disabled={locked || r.isExempt} value={r.fixed} onChange={(e) => setRate(i, { fixed: e.target.value })} />
                          </td>
                          <td className={CELL}>
                            <button
                              type="button"
                              aria-label="Remove category"
                              disabled={locked}
                              onClick={() => setForm({ ...form, rates: form.rates.filter((_, j) => j !== i) })}
                              className="text-error-500 hover:text-error-600 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {locked && (
                <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                  <Lock className="size-3" /> Amounts are locked because students have paid.
                </p>
              )}
            </div>
          </section>
        )}

        {view && (
          <section className="border-t border-gray-100 pt-5 dark:border-gray-800">
            <StepHeading n={3} title="Check and save" />
            {!input ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">Set the closing date to see what students will pay.</p>
            ) : previewError ? (
              <p className="text-sm text-warning-600 dark:text-orange-400">{previewError}</p>
            ) : preview && preview.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
                <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                  <thead>
                    <tr>
                      <th className={HEAD}>Category</th>
                      {preview[0].examples.map((x) => (
                        <th key={x.subjects} className={HEAD}>
                          {plural(x.subjects)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {preview.map((row, i) => (
                      <tr key={row.category ?? `all-${i}`}>
                        <td className={CELL}>{row.category ?? "Everyone else"}</td>
                        {row.isExempt ? (
                          <td className={CELL} colSpan={Math.max(row.examples.length, 1)}>
                            No fee
                          </td>
                        ) : (
                          row.examples.map((x) => (
                            <td key={x.subjects} className={CELL}>
                              {rupee(x.onTime)}
                              {x.late !== null && <span className="text-gray-500 dark:text-gray-400"> ({rupee(x.late)} with late fee)</span>}
                            </td>
                          ))
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">Working out the amounts…</p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              {view.exists && (
                <Button variant="danger" onClick={() => void remove()} disabled={busy} startIcon={<Trash2 className="size-4" />}>
                  Remove fees
                </Button>
              )}
              <Button onClick={() => void save()} disabled={busy || !input} startIcon={<Save className="size-4" />}>
                {busy ? "Saving…" : "Save"}
              </Button>
            </div>
          </section>
        )}
      </ComponentCard>

      <div className="mt-6">
        <ComponentCard title="Application form wording" desc="Printed on every student's application form (all exams of this college).">
          {wordingNotice && <Alert variant={wordingNotice.variant} title="Form wording" message={wordingNotice.message} onClose={() => setWordingNotice(null)} />}
          {!wording ? (
            !wordingNotice && (
              <p className="flex items-center gap-2 text-sm text-gray-500">
                <Loader2 className="size-4 animate-spin" /> Loading…
              </p>
            )
          ) : (
            <>
              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs text-gray-500 dark:text-gray-400">
                    Declaration the student accepts{wording.declarationIsDefault && " (built-in)"}
                  </label>
                  <Button variant="outline" size="sm" disabled={wordingBusy || declaration === ""} onClick={() => setDeclaration("")}>
                    Use the built-in text
                  </Button>
                </div>
                <textarea
                  rows={4}
                  maxLength={2000}
                  placeholder={wording.defaultDeclaration}
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                  value={declaration}
                  onChange={(e) => setDeclaration(e.target.value)}
                />
                {declaration === "" && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Blank: the built-in text is printed.</p>}
              </div>

              <div>
                <label className="mb-1 block text-xs text-gray-500 dark:text-gray-400">
                  Note under the subjects{wording.noteIsDefault && !noNote && " (built-in)"}
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  disabled={noNote}
                  placeholder={wording.defaultNote}
                  className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                />
                <div className="mt-2">
                  <Checkbox label="No note" checked={noNote} onChange={setNoNote} />
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => void saveWording()} disabled={wordingBusy} startIcon={<Save className="size-4" />}>
                  {wordingBusy ? "Saving…" : "Save"}
                </Button>
              </div>
            </>
          )}
        </ComponentCard>
      </div>
    </>
  );
}
