import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import Swal from "sweetalert2";
import { AlertTriangle, Download, Loader2, Mail, RefreshCw } from "lucide-react";
import PageMeta from "../../../components/common/PageMeta";
import ComponentCard from "../../../components/common/ComponentCard";
import Select from "../../../components/form/Select";
import Input from "../../../components/form/input/InputField";
import Checkbox from "../../../components/form/input/Checkbox";
import Button from "../../../components/ui/button/Button";
import Alert from "../../../components/ui/alert/Alert";
import { Choice } from "../Students Admin/StudentLinks";
import {
  toAcademicYearOptions,
  toCourseOptions,
  toPatternOptions,
  toSemesterOptions,
  useAcademicYear,
  useCourses,
  usePatterns,
  useSemesters,
} from "../../../data";
import { ExamFeesService, examFeesErrorMessage } from "../../../services/ExamFeesService";
import type { ExamFeeExamDto, ExamFeeKind } from "../../../services/ExamFeesService";
import { ExamApplicationsService, saveBlob } from "../../../services/ExamApplicationsService";
import type {
  ApplicationStatus,
  ExamApplicationExam,
  ExamApplicationRow,
  ExamApplicationSendPreview,
  FeeReport,
  FeeReportQuery,
} from "../../../services/ExamApplicationsService";

type Notice = { variant: "success" | "error" | "warning" | "info"; message: string };
type Tab = "applications" | "report";
type Filter = "all" | "notApplied" | "unpaid" | "paid" | "byStaff" | "attention";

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
const WARNING_BOX =
  "flex items-start gap-2 rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-orange-300";

const rupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
const dayOnly = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "";

const KIND_OPTIONS = [
  { value: "ATKT", label: "A.T.K.T" },
  { value: "REEXAM", label: "Re-Exam" },
  { value: "REVAL", label: "Revaluation" },
];

const statusText = (s: ApplicationStatus | null): string => {
  switch (s) {
    case "Draft":
      return "Chose subjects, not paid";
    case "Paid":
      return "Paid, being registered";
    case "Assigned":
      return "Paid · in the exam";
    case "AssignFailed":
      return "Paid · not registered";
    case "Cancelled":
      return "Cancelled";
    case "Refunded":
      return "Refunded";
    default:
      return "Not applied";
  }
};

const isPaid = (r: ExamApplicationRow) => r.status === "Paid" || r.status === "Assigned" || r.status === "AssignFailed";

const FILTERS: { value: Filter; label: string; test: (r: ExamApplicationRow) => boolean }[] = [
  { value: "all", label: "All", test: () => true },
  { value: "notApplied", label: "Not applied", test: (r) => r.status === null },
  { value: "unpaid", label: "Unpaid", test: (r) => r.status === "Draft" },
  { value: "paid", label: "Paid", test: isPaid },
  { value: "byStaff", label: "Registered by staff", test: (r) => r.registeredByStaff },
  { value: "attention", label: "Needs attention", test: (r) => r.status === "AssignFailed" || r.paidTwice || r.notInExam },
];

/** Asks for a line of text; resolves to null when cancelled. */
async function askText(title: string, label: string, confirmButtonText: string): Promise<string | null> {
  const res = await Swal.fire({
    title,
    input: "text",
    inputLabel: label,
    showCancelButton: true,
    confirmButtonText,
    inputValidator: (v) => (v.trim() ? undefined : "This is needed."),
  });
  return res.isConfirmed ? String(res.value).trim() : null;
}

const Chip = ({ label, value }: { label: string; value: string | number }) => (
  <span className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
    {label} <b className="ml-1 text-sm font-semibold text-gray-800 dark:text-white/90">{value}</b>
  </span>
);

const dayStartIso = (value: string, plusDays = 0): string => {
  const d = new Date(`${value}T00:00:00`);
  d.setDate(d.getDate() + plusDays);
  return d.toISOString();
};

export default function ExamApplications() {
  const { ayid, setAcademicYear, years } = useAcademicYear();
  const courses = useCourses();
  const patterns = usePatterns();
  const semesters = useSemesters();
  const courseOptions = useMemo(() => toCourseOptions(courses.data), [courses.data]);
  const patternOptions = useMemo(() => toPatternOptions(patterns.data), [patterns.data]);
  const semesterOptions = useMemo(() => toSemesterOptions(semesters.data), [semesters.data]);
  const yearOptions = useMemo(() => toAcademicYearOptions(years), [years]);

  const [tab, setTab] = useState<Tab>("applications");
  const [courseId, setCourseId] = useState("");
  const [semester, setSemester] = useState("");
  const [pattern, setPattern] = useState("");
  const [exams, setExams] = useState<ExamFeeExamDto[]>([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [examId, setExamId] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);

  // Step 2: links
  const [who, setWho] = useState<"all" | "one">("all");
  const [student, setStudent] = useState("");
  const [onlyNotPaid, setOnlyNotPaid] = useState(true);
  const [preview, setPreview] = useState<ExamApplicationSendPreview | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [sending, setSending] = useState(false);

  // Step 3: students
  const [data, setData] = useState<ExamApplicationExam | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [workingId, setWorkingId] = useState("");

  // Fee report
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [kind, setKind] = useState("");
  const [report, setReport] = useState<FeeReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [downloading, setDownloading] = useState(false);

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

  const resetExam = () => {
    setExamId("");
    setData(null);
    setPreview(null);
    setPreviewError("");
  };

  const selected = exams.find((e) => e.examId === examId) ?? null;
  const classReady = !!ayid && !!courseId && !!semester && !!pattern;

  const loadPreview = useCallback(async () => {
    if (!ayid || !courseId || !semester || !pattern || !examId) return;
    try {
      setPreview(await ExamApplicationsService.preview({ ayid, courseId, semester, pattern, examId, onlyNotPaid, student: who === "one" ? student : undefined }));
      setPreviewError("");
    } catch (err) {
      setPreview(null);
      setPreviewError(examFeesErrorMessage(err, "Could not check who the links would go to."));
    }
  }, [ayid, courseId, semester, pattern, examId, onlyNotPaid, who, student]);

  useEffect(() => {
    if (!examId) return;
    const t = window.setTimeout(() => void loadPreview(), 300);
    return () => window.clearTimeout(t);
  }, [examId, loadPreview]);

  const loadData = useCallback(async (id: string) => {
    setLoadingData(true);
    try {
      setData(await ExamApplicationsService.exam(id));
    } catch (err) {
      setData(null);
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The students could not be loaded.") });
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (examId) void loadData(examId);
  }, [examId, loadData]);

  const pickExam = (id: string) => {
    setNotice(null);
    setData(null);
    setPreview(null);
    setExamId(id);
  };

  const send = async () => {
    if (!ayid || !examId || !preview) return;
    const one = who === "one";
    const target = one ? `Student ${student.trim()}` : `${preview.sendable} student${preview.sendable === 1 ? "" : "s"}`;
    const ok = await Swal.fire({
      icon: "question",
      title: "Send the application links?",
      text: `${target} will get an email with a link to apply and pay${preview.closesAt ? `. Links work until ${dayOnly(preview.closesAt)}` : ""}. An earlier link for this exam stops working.`,
      showCancelButton: true,
      confirmButtonText: "Send links",
    });
    if (!ok.isConfirmed) return;
    setSending(true);
    setNotice(null);
    try {
      const r = await ExamApplicationsService.sendLinks({ ayid, courseId, semester, pattern, examId, onlyNotPaid, student: one ? student : undefined });
      setNotice({ variant: "success", message: r.message });
      if (one) setStudent("");
      await Promise.all([loadPreview(), loadData(examId)]);
    } catch (err) {
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The links could not be sent. Try again.") });
    } finally {
      setSending(false);
    }
  };

  /** Runs one row action, swaps the row for the answer, and refreshes the totals. */
  const act = async (row: ExamApplicationRow, run: () => Promise<ExamApplicationRow>, fail: string) => {
    setWorkingId(row.stdMstId);
    setNotice(null);
    try {
      const updated = await run();
      setData((d) => (d ? { ...d, rows: d.rows.map((r) => (r.stdMstId === updated.stdMstId ? updated : r)) } : d));
      if (examId) setData(await ExamApplicationsService.exam(examId));
    } catch (err) {
      setNotice({ variant: "error", message: examFeesErrorMessage(err, fail) });
    } finally {
      setWorkingId("");
    }
  };

  const paidAtOffice = async (row: ExamApplicationRow) => {
    const id = row.applicationId;
    if (!id) return;
    const text = await askText("Paid at the office", "Office receipt number or reference", "Save");
    if (text) await act(row, () => ExamApplicationsService.markPaidAtOffice(id, text), "The payment could not be saved.");
  };
  const cancelApplication = async (row: ExamApplicationRow) => {
    const id = row.applicationId;
    if (!id) return;
    const text = await askText("Cancel this application?", "Reason", "Cancel application");
    if (text) await act(row, () => ExamApplicationsService.cancel(id, text), "The application could not be cancelled.");
  };
  const registerAgain = async (row: ExamApplicationRow) => {
    const id = row.applicationId;
    if (id) await act(row, () => ExamApplicationsService.assign(id), "The student could not be registered.");
  };
  const refundDone = async (row: ExamApplicationRow) => {
    const id = row.applicationId;
    if (!id) return;
    const text = await askText("Refund done", "Note (for example the refund reference)", "Save");
    if (text) await act(row, () => ExamApplicationsService.refundDone(id, text), "The refund could not be saved.");
  };
  const recordOfficeFee = async (row: ExamApplicationRow) => {
    if (!examId) return;
    const text = await askText("Record office fee", "Office receipt number or reference", "Save");
    if (text) await act(row, () => ExamApplicationsService.recordOfficeFee(examId, row.stdMstId, text), "The fee could not be recorded.");
  };
  const receipt = async (row: ExamApplicationRow) => {
    if (!row.applicationId) return;
    setWorkingId(row.stdMstId);
    try {
      const { blob, fileName } = await ExamApplicationsService.receipt(row.applicationId);
      saveBlob(blob, fileName);
    } catch (err) {
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The form and receipt could not be downloaded.") });
    } finally {
      setWorkingId("");
    }
  };

  const rows = useMemo(() => {
    if (!data) return [];
    const test = FILTERS.find((f) => f.value === filter)?.test ?? (() => true);
    const q = search.trim().toLowerCase();
    return data.rows.filter((r) => test(r) && (!q || r.studentId.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)));
  }, [data, filter, search]);

  const reportQuery = (): FeeReportQuery => ({
    from: from ? dayStartIso(from) : undefined,
    to: to ? dayStartIso(to, 1) : undefined,
    kind: kind as ExamFeeKind | "",
    examId: examId || undefined,
  });

  const loadReport = async () => {
    setLoadingReport(true);
    setNotice(null);
    try {
      setReport(await ExamApplicationsService.report(reportQuery()));
    } catch (err) {
      setReport(null);
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The report could not be loaded.") });
    } finally {
      setLoadingReport(false);
    }
  };

  const downloadExcel = async () => {
    setDownloading(true);
    try {
      const { blob, fileName } = await ExamApplicationsService.reportExcel(reportQuery());
      saveBlob(blob, fileName);
    } catch (err) {
      setNotice({ variant: "error", message: examFeesErrorMessage(err, "The Excel file could not be downloaded.") });
    } finally {
      setDownloading(false);
    }
  };

  const skipped = preview
    ? [preview.noEmail && `${preview.noEmail} without an email`, preview.flagged && `${preview.flagged} flagged`, preview.inactive && `${preview.inactive} inactive`].filter(Boolean)
    : [];

  return (
    <>
      <PageMeta title="Exam Applications" description="Send ATKT, re-exam and revaluation application links and see who applied and paid" />
      <ComponentCard title="Exam Applications" desc="Students apply and pay from an emailed link. See who has applied, take fees at the office, and download the fee report.">
        <div>
          <Choice
            value={tab}
            onChange={setTab}
            options={[
              { value: "applications", label: "Applications" },
              { value: "report", label: "Fee report" },
            ]}
          />
        </div>

        {notice && <Alert variant={notice.variant} title="Exam Applications" message={notice.message} onClose={() => setNotice(null)} />}

        {tab === "applications" && (
          <>
            <section>
              <StepHeading n={1} title="Choose the class and exam" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Select
                  label="Course"
                  placeholder="Select Course"
                  options={courseOptions}
                  value={courseId}
                  onChange={(v) => {
                    setCourseId(v);
                    setExams([]);
                    resetExam();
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
                    resetExam();
                  }}
                />
                <Select
                  label="Semester"
                  placeholder="Select Semester"
                  options={semesterOptions}
                  value={semester}
                  onChange={(v) => {
                    setSemester(v);
                    resetExam();
                  }}
                />
                <Select
                  label="Pattern"
                  placeholder="Select Pattern"
                  options={patternOptions}
                  value={pattern}
                  onChange={(v) => {
                    setPattern(v);
                    resetExam();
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
                    <p className="text-sm text-gray-500 dark:text-gray-400">No active A.T.K.T, Re-Exam or Revaluation exams for this class. Create one in Exam Master.</p>
                  ) : (
                    exams.map((e) => (
                      <button
                        key={e.examId}
                        type="button"
                        disabled={!classReady}
                        onClick={() => pickExam(e.examId)}
                        className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          e.examId === examId
                            ? "border-brand-500 bg-brand-50 dark:border-brand-500 dark:bg-brand-500/10"
                            : "border-gray-200 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/[0.03]"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="font-medium text-gray-800 dark:text-white/90">{e.examName}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${kindBadge[e.kind] ?? kindBadge.ATKT}`}>{e.kindLabel}</span>
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {e.hasSetup ? (
                            `Fees set · closes ${dateTime(e.closesAt)}`
                          ) : (
                            <>
                              Fees not set — set them in{" "}
                              <Link to="/Staff/ExamFees" className="text-brand-500 hover:underline" onClick={(ev) => ev.stopPropagation()}>
                                Exam Fees
                              </Link>
                            </>
                          )}
                        </span>
                      </button>
                    ))
                  )}
                  {!classReady && exams.length > 0 && <p className="text-xs text-gray-500 dark:text-gray-400">Choose the semester and pattern to pick an exam.</p>}
                </div>
              )}
            </section>

            {selected && classReady && (
              <section className="border-t border-gray-100 pt-5 dark:border-gray-800">
                <StepHeading n={2} title="Send links" />
                <div className="flex flex-wrap items-center gap-3">
                  <Choice
                    value={who}
                    onChange={setWho}
                    options={[
                      { value: "all", label: "Everyone" },
                      { value: "one", label: "One student" },
                    ]}
                  />
                  {who === "one" && (
                    <div className="w-48">
                      <Input placeholder="Student ID" value={student} onChange={(e) => setStudent(e.target.value.replace(/[^a-zA-Z0-9]/g, ""))} />
                    </div>
                  )}
                  <Checkbox label="Skip students who have paid" checked={onlyNotPaid} onChange={setOnlyNotPaid} />
                </div>

                {previewError && <p className="mt-3 text-sm text-error-600 dark:text-error-400">{previewError}</p>}
                {preview && !preview.feesSet && (
                  <p className={`mt-3 ${WARNING_BOX}`}>
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                      Fees are not set for this exam, so links cannot be sent. Set them in{" "}
                      <Link to="/Staff/ExamFees" className="font-medium underline">
                        Exam Fees
                      </Link>{" "}
                      first.
                    </span>
                  </p>
                )}
                {preview && (
                  <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
                    <b className="font-semibold text-gray-800 dark:text-white/90">{preview.students}</b> can apply · {preview.paid} paid · {preview.emailed} have a working link · {preview.noEmail} without email ·{" "}
                    {preview.flagged} flagged
                    {preview.lastSentAt && <> · last sent {dateTime(preview.lastSentAt)}</>}
                  </p>
                )}
                {preview?.closesAt && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Links work until {dateTime(preview.closesAt)}.</p>}

                <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {who === "one" ? (
                      student.trim() ? (
                        <>
                          To <b className="font-medium text-gray-800 dark:text-white/90">{student.trim()}</b>
                        </>
                      ) : (
                        "Enter a Student ID"
                      )
                    ) : preview ? (
                      <>
                        To <b className="font-medium text-gray-800 dark:text-white/90">{preview.sendable}</b> of {preview.students} students
                        {skipped.length > 0 && <> (skipping {skipped.join(", ")}; fix under Student Master &gt; Check emails)</>}
                      </>
                    ) : (
                      "Checking…"
                    )}
                  </p>
                  <Button
                    onClick={() => void send()}
                    disabled={sending || !preview || !preview.feesSet || (who === "one" ? !student.trim() : preview.sendable === 0)}
                    startIcon={<Mail className="size-4" />}
                  >
                    {sending ? "Sending…" : "Send links"}
                  </Button>
                </div>
              </section>
            )}

            {selected && classReady && (
              <section className="border-t border-gray-100 pt-5 dark:border-gray-800">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-800 dark:text-white/90">
                    <span className="flex size-6 items-center justify-center rounded-full bg-brand-500 text-xs text-white">3</span>
                    Students
                  </h4>
                  <Button variant="outline" size="sm" disabled={loadingData} onClick={() => void loadData(examId)} startIcon={<RefreshCw className={`size-4 ${loadingData ? "animate-spin" : ""}`} />}>
                    Refresh
                  </Button>
                </div>

                {data && !data.onlinePaymentReady && (
                  <p className={`mb-3 ${WARNING_BOX}`}>
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>Online payment is not set up for this college yet (Platform → Payment gateway). Students can apply; take fees at the office.</span>
                  </p>
                )}

                {!data ? (
                  <p className="flex items-center gap-2 text-sm text-gray-500">
                    <Loader2 className="size-4 animate-spin" /> Loading students…
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <Chip label="Links sent" value={data.linksSent} />
                      <Chip label="Applied" value={data.applied} />
                      <Chip label="Paid" value={data.paid} />
                      <Chip label="In the exam" value={data.assigned} />
                      <Chip label="Registered by staff" value={data.registeredByStaff} />
                      <Chip label="Need attention" value={data.needAttention} />
                      <Chip label="Collected" value={rupee(data.collected)} />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <div className="flex flex-wrap gap-1">
                        {FILTERS.map((f) => (
                          <button
                            key={f.value}
                            type="button"
                            onClick={() => setFilter(f.value)}
                            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                              filter === f.value ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/[0.05] dark:text-gray-400"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                      <div className="w-full sm:w-64">
                        <Input placeholder="Search by ID or name" value={search} onChange={(e) => setSearch(e.target.value)} />
                      </div>
                    </div>

                    <div className="mt-4 overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
                      <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                        <thead>
                          <tr>
                            <th className={HEAD}>Student ID</th>
                            <th className={HEAD}>Name</th>
                            <th className={HEAD}>Link</th>
                            <th className={HEAD}>Application</th>
                            <th className={HEAD}>Subjects</th>
                            <th className={HEAD}>Amount</th>
                            <th className={HEAD}>Receipt no.</th>
                            <th className={HEAD}>Paid on / via</th>
                            <th className={HEAD}></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                          {rows.length === 0 && (
                            <tr>
                              <td className={CELL} colSpan={9}>
                                No students to show.
                              </td>
                            </tr>
                          )}
                          {rows.map((r) => {
                            const busy = workingId === r.stdMstId;
                            return (
                              <tr key={r.stdMstId} title={r.note ?? undefined}>
                                <td className={CELL}>{r.studentId}</td>
                                <td className={CELL}>{r.name}</td>
                                <td className={CELL}>{r.linkState}</td>
                                <td className={CELL}>
                                  {r.registeredByStaff ? (
                                    <span className="text-warning-700 dark:text-orange-400">Registered by staff · no fee recorded</span>
                                  ) : r.notInExam ? (
                                    <span className="text-error-600 dark:text-error-400">Paid · removed from the exam</span>
                                  ) : (
                                    statusText(r.status)
                                  )}
                                  {r.assignError && <div className="text-xs text-error-600 dark:text-error-400">{r.assignError}</div>}
                                  {r.paidTwice && (
                                    <span className="mt-1 inline-block rounded-full bg-error-50 px-2 py-0.5 text-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-400">
                                      Paid twice — refund one
                                    </span>
                                  )}
                                </td>
                                <td className={CELL}>{r.status ? r.subjects : ""}</td>
                                <td className={CELL}>{r.amount !== null ? rupee(r.amount) : ""}</td>
                                <td className={CELL}>{r.receiptNo ?? ""}</td>
                                <td className={CELL}>
                                  {dateTime(r.paidAt)}
                                  {r.paidVia && <div className="text-xs text-gray-500 dark:text-gray-400">{r.paidVia}</div>}
                                </td>
                                <td className={CELL}>
                                  <div className="flex flex-wrap gap-1.5">
                                    {r.status === "Draft" && (
                                      <>
                                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void paidAtOffice(r)}>
                                          Paid at office
                                        </Button>
                                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void cancelApplication(r)}>
                                          Cancel
                                        </Button>
                                      </>
                                    )}
                                    {r.registeredByStaff && (
                                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void recordOfficeFee(r)}>
                                        Record office fee
                                      </Button>
                                    )}
                                    {(r.status === "AssignFailed" || r.status === "Paid" || r.notInExam) && (
                                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void registerAgain(r)}>
                                        Register again
                                      </Button>
                                    )}
                                    {r.paidTwice && (
                                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void refundDone(r)}>
                                        Refund done
                                      </Button>
                                    )}
                                    {isPaid(r) && (
                                      <Button size="sm" variant="outline" disabled={busy} onClick={() => void receipt(r)} startIcon={<Download className="size-3.5" />}>
                                        Form &amp; receipt
                                      </Button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            )}
          </>
        )}

        {tab === "report" && (
          <section>
            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-3">
              <div>
                <label className={LABEL}>From</label>
                <input type="date" className={DATE_INPUT} value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div>
                <label className={LABEL}>To</label>
                <input type="date" className={DATE_INPUT} value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
              <Select label="Kind" placeholder="All" options={KIND_OPTIONS} value={kind} onChange={setKind} />
            </div>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
                <Button onClick={() => void loadReport()} disabled={loadingReport}>
                  {loadingReport ? "Loading…" : "Show report"}
                </Button>
                <Button variant="outline" onClick={() => void downloadExcel()} disabled={downloading} startIcon={<Download className="size-4" />}>
                  {downloading ? "Preparing…" : "Download Excel"}
                </Button>
            </div>
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {selected ? `Only the exam chosen on the Applications tab: ${selected.examName}.` : "All exams. Choose an exam on the Applications tab to limit the report to it."}
            </p>

            {report && (
              <>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Chip label="Total" value={rupee(report.total)} />
                  <Chip label="Online" value={rupee(report.online)} />
                  <Chip label="At office" value={rupee(report.office)} />
                  <Chip label="Fee waived" value={report.waived} />
                </div>
                <div className="mt-4 overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
                  <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                    <thead>
                      <tr>
                        <th className={HEAD}>Receipt no.</th>
                        <th className={HEAD}>Paid on</th>
                        <th className={HEAD}>Student ID</th>
                        <th className={HEAD}>Name</th>
                        <th className={HEAD}>Exam</th>
                        <th className={HEAD}>Kind</th>
                        <th className={HEAD}>Semester</th>
                        <th className={HEAD}>Subjects</th>
                        <th className={HEAD}>Amount</th>
                        <th className={HEAD}>Via</th>
                        <th className={HEAD}>Reference</th>
                        <th className={HEAD}>Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {report.rows.length === 0 && (
                        <tr>
                          <td className={CELL} colSpan={12}>
                            No payments in this period.
                          </td>
                        </tr>
                      )}
                      {report.rows.map((r, i) => (
                        <tr key={`${r.receiptNo ?? "none"}-${i}`}>
                          <td className={CELL}>{r.receiptNo ?? ""}</td>
                          <td className={CELL}>{dateTime(r.paidAt)}</td>
                          <td className={CELL}>{r.studentId}</td>
                          <td className={CELL}>{r.name}</td>
                          <td className={CELL}>{r.exam}</td>
                          <td className={CELL}>{r.kindLabel}</td>
                          <td className={CELL}>{r.semester ?? ""}</td>
                          <td className={CELL}>{r.subjects}</td>
                          <td className={CELL}>{rupee(r.amount)}</td>
                          <td className={CELL}>{r.paidVia ?? ""}</td>
                          <td className={CELL} title={r.gatewayTxnId ?? undefined}>
                            {r.reference ?? ""}
                          </td>
                          <td className={CELL}>{r.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}
      </ComponentCard>
    </>
  );
}
