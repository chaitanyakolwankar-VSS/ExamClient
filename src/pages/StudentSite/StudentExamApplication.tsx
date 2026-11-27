import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, CheckCircle2, Clock, Download, Info, Loader2, RefreshCw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentApplicationService, studentReason } from "../../services/StudentAccessService";
import type { ApplicationFee, ApplicationPayResult, StudentApplicationView } from "../../services/StudentAccessService";
import { day } from "./format";

interface Props {
  /** The session ended: the page goes back to the code step. */
  onEnded: () => void;
}

const rupee = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const dateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

const STATUS_CHIP: Record<string, string> = {
  Failed: "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400",
  Absent: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400",
  Passed: "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400",
  NotAttempted: "bg-gray-100 text-gray-600 dark:bg-white/[0.06] dark:text-gray-400",
};
const STATUS_LABEL: Record<string, string> = { NotAttempted: "Not attempted" };

/** Sends the student to the payment gateway: a link, or a form posted to it. */
function goToGateway(redirect: NonNullable<ApplicationPayResult["redirect"]>) {
  if (redirect.method === "GET") {
    window.location.assign(redirect.url);
    return;
  }
  const form = document.createElement("form");
  form.method = "POST";
  form.action = redirect.url;
  form.style.display = "none";
  Object.entries(redirect.fields).forEach(([name, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}

const StepTitle = ({ n, title }: { n: number; title: string }) => (
  <h2 className="mb-3 flex items-center gap-2 text-base font-semibold">
    <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">{n}</span>
    {title}
  </h2>
);

const STEPS = ["Subjects", "Fee & declaration", "Pay", "Form & receipt"];

/** Where the student is: the steps before the current one show a tick. */
function Progress({ current }: { current: number }) {
  return (
    <ol aria-label="Steps" className="mt-4 grid grid-cols-4 gap-1">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} aria-current={active ? "step" : undefined} className="flex flex-col items-center gap-1 text-center">
            <span
              className={`flex size-7 items-center justify-center rounded-full text-xs font-semibold ${
                done || active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              } ${active ? "ring-2 ring-primary/30 ring-offset-2 ring-offset-background" : ""}`}
            >
              {done ? <Check className="size-4" aria-hidden="true" /> : n}
            </span>
            <span className={`text-[11px] leading-tight ${active ? "font-medium text-foreground" : "text-muted-foreground"}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Hands a downloaded PDF to the browser under this name. */
function savePdf(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * An exam application link (A.T.K.T, re-exam or revaluation): the student picks the subjects, sees the fee, and pays
 * (or just applies when there is no fee). Coming back from the payment gateway, the API checks the payment itself.
 */
export default function StudentExamApplication({ onEnded }: Props) {
  const [view, setView] = useState<StudentApplicationView | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [fee, setFee] = useState<ApplicationFee | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [checking, setChecking] = useState(false);
  const [declared, setDeclared] = useState(false);
  const [downloading, setDownloading] = useState<"form" | "receipt" | null>(null);
  const started = useRef(false);

  const failed = useCallback(
    (err: unknown, fallback: string) => {
      if ((err as { response?: { status?: number } })?.response?.status === 401) onEnded();
      else setError(studentReason(err, fallback));
    },
    [onEnded],
  );

  const adopt = useCallback((v: StudentApplicationView) => {
    setView(v);
    const draft = v.application?.status === "Draft" ? v.application.subjectIds : null;
    setSelection(draft ?? v.subjects.filter((s) => s.suggested && s.selectable).map((s) => s.subjectId));
    setFee(null);
    setDeclared(false);
    setError(null);
  }, []);

  const load = useCallback(
    async (afterPayment = false) => {
      try {
        adopt(afterPayment ? await StudentApplicationService.checkPayment() : await StudentApplicationService.view());
      } catch (err) {
        failed(err, "Your application could not be loaded. Check your connection and try again.");
      }
    },
    [adopt, failed],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(window.location.search);
    const returning = params.has("payment");
    if (returning) {
      params.delete("payment");
      const rest = params.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
    }
    void load(returning);
  }, [load]);

  const paid = view?.application?.status === "Paid" || view?.application?.status === "Assigned" || view?.application?.status === "AssignFailed";
  const canApply = !!view && !paid && !view.message && view.isOpen;
  const last = view?.application?.lastPayment ?? null;
  const mismatch = last?.status === "Mismatch";

  // The fee for the ticked subjects, re-worked a moment after the last tick.
  useEffect(() => {
    if (!canApply) return;
    if (selection.length === 0) {
      setFee(null);
      return;
    }
    let cancelled = false;
    setQuoting(true);
    const t = window.setTimeout(() => {
      StudentApplicationService.quote(selection)
        .then((f) => {
          if (cancelled) return;
          setFee(f);
          setError(null);
        })
        .catch((err) => {
          if (cancelled) return;
          setFee(null);
          failed(err, "The fee could not be worked out. Try again.");
        })
        .finally(() => {
          if (!cancelled) setQuoting(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [canApply, selection, failed]);

  const names = useMemo(() => new Map((view?.subjects ?? []).map((s) => [s.subjectId, s])), [view]);
  const atMost = view?.maxSubjects ?? null;
  const full = atMost !== null && selection.length >= atMost;

  const toggle = (id: string) =>
    setSelection((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : atMost !== null && cur.length >= atMost ? cur : [...cur, id]));

  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      const r = await StudentApplicationService.pay(selection);
      if (r.redirect) {
        goToGateway(r.redirect);
        return;
      }
      await load();
    } catch (err) {
      failed(err, "Your application could not be saved. Try again.");
    }
    setPaying(false);
  };

  const check = async () => {
    setChecking(true);
    await load(true);
    setChecking(false);
  };

  const download = async (part: "form" | "receipt") => {
    setDownloading(part);
    try {
      const { blob, fileName } = await (part === "form" ? StudentApplicationService.form() : StudentApplicationService.receipt());
      savePdf(blob, fileName);
    } catch (err) {
      failed(err, part === "form" ? "The application form could not be downloaded. Try again." : "The receipt could not be downloaded. Try again.");
    } finally {
      setDownloading(null);
    }
  };

  if (!view)
    return error ? (
      <p role="alert" className="flex items-start gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
        <XCircle className="mt-0.5 size-4 shrink-0" /> {error}
      </p>
    ) : (
      <div className="flex justify-center py-16">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );

  const app = view.application;
  const step = paid ? 4 : selection.length === 0 ? 1 : declared ? 3 : 2;
  const statusLine =
    app?.status === "Assigned"
      ? "You are registered for this exam."
      : app?.status === "AssignFailed"
        ? "Paid. The exam office will complete your registration."
        : "Your registration is being completed.";

  return (
    <div className="mx-auto max-w-lg">
      <header className="px-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{view.examName}</h1>
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">{view.kindLabel}</span>
        </div>
        {view.basedOn && <p className="mt-1 text-sm text-muted-foreground">Based on: {view.basedOn}</p>}
        {view.closesAt && <p className="mt-1 text-sm text-muted-foreground">Apply by {day(view.closesAt)}</p>}
      </header>

      {view.notes && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-muted px-4 py-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="whitespace-pre-line">{view.notes}</span>
        </p>
      )}

      {!view.message && (paid || view.isOpen) && <Progress current={step} />}

      {paid && app ? (
        <section className="mt-4 rounded-2xl border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2 text-success-600 dark:text-success-400">
            <CheckCircle2 className="size-6" />
            <h2 className="text-lg font-semibold">{app.paidVia === "Waived" ? "No fee for your category" : "Paid"}</h2>
          </div>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            {app.receiptNo && (
              <>
                <dt className="text-muted-foreground">Receipt no.</dt>
                <dd className="font-medium">{app.receiptNo}</dd>
              </>
            )}
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="font-medium">{rupee(app.fee?.total ?? app.amountDue)}</dd>
            {app.paidAt && (
              <>
                <dt className="text-muted-foreground">Paid on</dt>
                <dd className="font-medium">{dateTime(app.paidAt)}</dd>
              </>
            )}
          </dl>
          <p className="mt-4 text-sm font-medium">Subjects applied for</p>
          <ul className="mt-1 space-y-1 text-sm">
            {app.subjectIds.map((id) => {
              const s = names.get(id);
              return (
                <li key={id}>
                  {s ? `${s.code} · ${s.name}` : id}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-sm">{statusLine}</p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button size="lg" className="h-11 flex-1 text-base" onClick={() => void download("form")} disabled={downloading !== null}>
              {downloading === "form" ? <Loader2 className="animate-spin" /> : <Download />} Application form
            </Button>
            <Button size="lg" variant="outline" className="h-11 flex-1 text-base" onClick={() => void download("receipt")} disabled={downloading !== null}>
              {downloading === "receipt" ? <Loader2 className="animate-spin" /> : <Download />} Receipt
            </Button>
          </div>
          {view.formNote && <p className="mt-3 text-xs text-muted-foreground">Print the application form and submit it with your previous marksheets if the college asks.</p>}
        </section>
      ) : view.message ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border bg-card px-4 py-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Clock className="size-6 text-muted-foreground" />
          </div>
          <p className="text-base font-medium">{view.message}</p>
        </div>
      ) : !view.isOpen ? (
        <p className="mt-6 text-center text-base font-medium">Applications are closed.</p>
      ) : (
        <>
          {last && (last.status === "Pending" || last.status === "Created") && (
            <div className="mt-4 rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-orange-300">
              <p>Your last payment is being checked. If money left your account, don&apos;t pay again; refresh in a few minutes.</p>
              <Button size="sm" variant="outline" className="mt-2" onClick={check} disabled={checking}>
                {checking ? <Loader2 className="animate-spin" /> : <RefreshCw />} Check again
              </Button>
            </div>
          )}
          {last && (last.status === "Failed" || last.status === "Expired") && (
            <p className="mt-4 rounded-xl bg-muted px-4 py-3 text-sm">Your last payment did not go through. You can try again.</p>
          )}
          {mismatch && (
            <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              There was a problem with your last payment. Please contact the exam office before paying again.
            </p>
          )}

          <section className="mt-5">
            <StepTitle n={1} title="Subjects" />
            {atMost !== null && <p className="mb-2 px-1 text-xs text-muted-foreground">At most {atMost} subjects</p>}
            <ul className="space-y-2">
              {view.subjects.map((s) => {
                const checked = selection.includes(s.subjectId);
                const disabled = !s.selectable || (!checked && full);
                return (
                  <li key={s.subjectId}>
                    <label
                      className={`flex items-start gap-3 rounded-xl border px-3 py-3 ${
                        checked ? "border-primary bg-primary/5" : "bg-card"
                      } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                    >
                      <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]" checked={checked} disabled={disabled} onChange={() => toggle(s.subjectId)} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium break-words">
                          {s.code} · {s.name}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                          <span className={`rounded-full px-2 py-0.5 font-medium ${STATUS_CHIP[s.status] ?? STATUS_CHIP.NotAttempted}`}>{STATUS_LABEL[s.status] ?? s.status}</span>
                          {s.marks && <span className="text-muted-foreground">{s.marks}</span>}
                        </span>
                        {!s.selectable && s.reason && <span className="mt-1 block text-xs text-muted-foreground">{s.reason}</span>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="mt-6">
            <StepTitle n={2} title="Fee & declaration" />
            <div className="rounded-xl border bg-card px-4 py-3 text-sm">
              {selection.length === 0 ? (
                <p className="text-muted-foreground">Choose at least one subject</p>
              ) : !fee ? (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Working out the fee…
                </p>
              ) : (
                <>
                  <ul className="space-y-1">
                    {fee.lines.map((l, i) => (
                      <li key={`${l.label}-${i}`} className="flex justify-between gap-3">
                        <span>{l.label}</span>
                        <span>{rupee(l.amount)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 flex justify-between gap-3 border-t pt-2 text-base font-semibold">
                    <span>Total</span>
                    <span>{rupee(fee.total)}</span>
                  </p>
                  {fee.isLate && <p className="mt-1 text-xs text-muted-foreground">Includes the late fee</p>}
                  {fee.isExempt && <p className="mt-1 text-xs text-muted-foreground">No fee for your category</p>}
                </>
              )}
            </div>

            <div className="mt-3 rounded-xl border bg-card px-4 py-3">
              <p className="text-sm font-medium">Declaration</p>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{view.declaration}</p>
              <label className="mt-3 flex cursor-pointer items-start gap-3 border-t pt-3">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]" checked={declared} onChange={(e) => setDeclared(e.target.checked)} />
                <span className="text-sm font-medium">I have read and accept this declaration.</span>
              </label>
            </div>
            {view.formNote && (
              <p className="mt-3 flex items-start gap-2 px-1 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span className="whitespace-pre-line">Note: {view.formNote}</span>
              </p>
            )}
          </section>

          {!mismatch && (
            <section className="mt-6">
              <StepTitle n={3} title="Pay" />
              <Button size="lg" className="h-12 w-full text-base" onClick={pay} disabled={paying || quoting || !fee || selection.length === 0 || !declared}>
                {paying && <Loader2 className="animate-spin" />} {paying ? "Please wait" : fee && fee.total > 0 ? `Pay ${rupee(fee.total)}` : "Apply"}
              </Button>
              {!declared && selection.length > 0 && <p className="mt-2 px-1 text-xs text-muted-foreground">Accept the declaration above to continue.</p>}
            </section>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="mt-4 px-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
