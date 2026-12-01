import { useMemo, useState } from "react";
import Select from "../../../../components/form/Select";
import Input from "../../../../components/form/input/InputField";
import Button from "../../../../components/ui/button/Button";
import Alert from "../../../../components/ui/alert/Alert";
import { useCourses, useExams, toCourseOptions, toExamOptions } from "../../../../data";
import { previewRules, type PreviewResult, type PreviewHead, type PreviewCondition } from "../../../../services/OrdinanceService";
import { operatorWord } from "./ruleHelpers";

interface Props {
  ruleSetId: string;
  ruleSetName: string;
  patternName: string;
  examType?: string;
}

const badge = "inline-block rounded-full px-2 py-0.5 text-xs font-medium";

const errorText = (e: unknown): string => {
  const err = e as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || "Could not check this seat number.";
};

const marks = (v: number | null) => (v === null || v === undefined ? "-" : String(v));

const headCell = (h: PreviewHead, symbol: string | null) => {
  if (h.absent) return { text: "Absent", changed: false, failing: true };
  const changed = h.marksBefore !== h.marksAfter;
  const grace = h.grace ? ` (${h.grace}${changed ? symbol ?? "" : ""})` : "";
  const text = changed
    ? `${marks(h.marksBefore)} → ${marks(h.marksAfter)}${grace}`
    : `${marks(h.marksAfter)}${grace}`;
  const failing = h.marksAfter === null || h.marksAfter < h.pass;
  return { text, changed, failing };
};

/** "Failing heads/subjects is 2 (this student: 3)"; yes/no facts read Yes/No. */
const conditionText = (c: PreviewCondition) => {
  const yn = (v: string | number) => (String(v) === "1" ? "Yes" : String(v) === "0" ? "No" : String(v));
  const kind = c.valueKind ?? "number";
  const value = kind === "yesno" ? yn(c.value) : c.value;
  const actual = kind === "yesno" ? yn(c.actual) : c.actual;
  return `${c.label} ${operatorWord(c.operator)} ${value} (this student: ${actual})`;
};

const TestOnStudentPanel: React.FC<Props> = ({ ruleSetId, ruleSetName, patternName, examType }) => {
  const [courseId, setCourseId] = useState("");
  const [examId, setExamId] = useState("");
  const [seatNo, setSeatNo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<PreviewResult | null>(null);

  const courses = useCourses();
  const exams = useExams({ courseId, purpose: "all" });
  const courseOptions = useMemo(() => toCourseOptions(courses.data), [courses.data]);
  const examOptions = useMemo(() => {
    const list = exams.data ?? [];
    const fitting = examType ? list.filter((e) => !e.examType || e.examType.toLowerCase() === examType.toLowerCase()) : list;
    return toExamOptions(fitting.length > 0 ? fitting : list);
  }, [exams.data, examType]);

  const check = async () => {
    if (!examId) return setError("Choose the exam first.");
    if (!seatNo.trim()) return setError("Type a seat number.");
    setLoading(true);
    setError("");
    setResult(null);
    try {
      setResult(await previewRules({ examId, seatNo: seatNo.trim() }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-label={`Test ${ruleSetName} on a student`} className="space-y-4" data-ruleset={ruleSetId}>
      <div>
        <h3 className="font-medium text-gray-800 dark:text-white/90">Test on a student</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Uses the rules as saved ({patternName}, {ruleSetName}). Nothing is changed — results are not saved.
        </p>
      </div>

      <form
        className="grid grid-cols-1 gap-3 md:grid-cols-4 md:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <Select
          label="Course"
          options={courseOptions}
          value={courseId}
          onChange={(v) => {
            setCourseId(v);
            setExamId("");
            setResult(null);
          }}
        />
        <Select
          label="Exam"
          options={examOptions}
          value={examId}
          disabled={!courseId}
          onChange={(v) => {
            setExamId(v);
            setResult(null);
          }}
        />
        <Input id="preview-seat" label="Seat number" value={seatNo} onChange={(e) => setSeatNo(e.target.value)} />
        <Button disabled={loading} onClick={() => void check()} className="w-full md:w-auto">
          {loading ? "Checking…" : "Check this student"}
        </Button>
      </form>

      <div aria-live="polite" className="space-y-4">
        {loading && <p className="text-sm text-gray-600 dark:text-gray-400">Checking…</p>}
        {error && <Alert variant="error" title="Could not check" message={error} />}
        {result && <ResultView r={result} />}
      </div>
    </section>
  );
};

const ResultView: React.FC<{ r: PreviewResult }> = ({ r }) => {
  const changed = r.resultBefore !== r.resultAfter;
  return (
    <>
      <div className="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {r.seatNo} — {r.studentName} — {r.examName}
        </p>
        <p className="mt-1 font-medium text-gray-800 dark:text-white/90">
          Result without rules: {r.resultBefore} → with rules:{" "}
          <span className={changed ? "text-success-600" : ""}>{r.resultAfter}</span>
          {r.sgpiAfter !== null && r.sgpiAfter !== undefined && (
            <span className="ml-2 text-sm font-normal text-gray-600 dark:text-gray-400">SGPI with rules: {r.sgpiAfter}</span>
          )}
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
        <table className="min-w-full text-sm">
          <caption className="sr-only">Marks before and after the rules</caption>
          <thead className="bg-gray-50 text-left dark:bg-gray-800">
            <tr>
              <th scope="col" className="px-3 py-2">Subject</th>
              <th scope="col" className="px-3 py-2">Marks (before → after)</th>
              <th scope="col" className="px-3 py-2">Result</th>
            </tr>
          </thead>
          <tbody>
            {r.subjects.map((s) => (
              <tr key={s.code} className="border-t border-gray-200 align-top dark:border-gray-700">
                <td className="px-3 py-2">
                  <span className="font-medium">{s.code}</span> {s.name}
                </td>
                <td className="px-3 py-2">
                  <ul className="space-y-1">
                    {s.heads.map((h) => {
                      const c = headCell(h, s.graceSymbol);
                      return (
                        <li key={h.head} className="whitespace-nowrap">
                          <span className="text-gray-500">{h.label} (pass {h.pass}/{h.outOf}): </span>
                          <span
                            className={`rounded px-1 ${c.changed ? "bg-success-50 font-medium text-success-700 dark:bg-success-500/15" : ""} ${c.failing ? "font-semibold text-error-600" : ""}`}
                          >
                            {c.text}
                          </span>
                          {c.failing && <span className="ml-1 text-xs text-error-600">failing</span>}
                        </li>
                      );
                    })}
                  </ul>
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  {s.passedBefore ? "Pass" : "Fail"} → {s.passedAfter ? "Pass" : "Fail"}
                  {s.passedBefore !== s.passedAfter && (
                    <span className={`${badge} ml-2 bg-success-50 text-success-700 dark:bg-success-500/15`}>Changed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h4 className="mb-2 font-medium text-gray-800 dark:text-white/90">Rules, in the order they run</h4>
        {r.rules.length === 0 ? (
          <p className="text-sm text-gray-600 dark:text-gray-400">This rule set has no rules yet.</p>
        ) : (
          <ol className="space-y-3">
            {r.rules.map((rule, index) => (
              <li key={rule.ruleId} className="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-gray-800 dark:text-white/90">
                    {index + 1}. {rule.name}
                  </span>
                  {!rule.enabled ? (
                    <span className={`${badge} bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400`}>Off</span>
                  ) : rule.applied ? (
                    <span className={`${badge} bg-success-50 text-success-700 dark:bg-success-500/15`}>Applied</span>
                  ) : (
                    <span className={`${badge} bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400`}>Not applied</span>
                  )}
                </div>
                {rule.conditions.length > 0 && (
                  <ul className="mt-2 space-y-0.5 text-sm text-gray-700 dark:text-gray-300">
                    {rule.conditions.map((c, i) => (
                      <li key={i}>
                        <span className={c.met ? "text-success-600" : "text-error-600"} aria-label={c.met ? "met" : "not met"}>
                          {c.met ? "✓" : "✗"}
                        </span>{" "}
                        {conditionText(c)}
                      </li>
                    ))}
                  </ul>
                )}
                {rule.effect && <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">{rule.effect}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </>
  );
};

export default TestOnStudentPanel;
