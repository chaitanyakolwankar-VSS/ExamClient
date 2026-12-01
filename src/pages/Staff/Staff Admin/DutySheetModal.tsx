import { useMemo, useState } from "react";
import { CalendarDays, CalendarRange, Printer } from "lucide-react";
import { Modal } from "../../../components/ui/modal";
import Button from "../../../components/ui/button/Button";
import { DutyChartService } from "../../../services/StaffLetterService";
import { fullDate, weekdayShort } from "./dutyModel";
import { openPdf } from "./letterHelpers";
import type { LetterRow } from "./LettersView";

interface Props {
  chartId: string;
  /** The chart's days, yyyy-MM-dd. */
  days: string[];
  /** The saved letters: who is on duty on which day. */
  rows: LetterRow[];
  onClose: () => void;
}

const card = (on: boolean) =>
  `flex w-full items-start gap-3 rounded-xl border p-3 text-left transition focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:outline-hidden ${
    on ? "border-brand-500 bg-brand-50 dark:border-brand-500/60 dark:bg-brand-500/10" : "border-gray-200 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/[0.03]"
  }`;

/** Prints the daily duty sheet: the whole exam period or one day, each session a table of who is on duty, to sign on the day. */
export default function DutySheetModal({ chartId, days, rows, onClose }: Props) {
  // People on duty (not other work) per day, from the saved letters.
  const onDuty = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of rows) {
      for (const date of new Set((r.duties ?? []).filter((d) => d.time !== "Full day").map((d) => d.date))) count.set(date, (count.get(date) ?? 0) + 1);
    }
    return count;
  }, [rows]);
  const withDuty = days.filter((d) => (onDuty.get(d) ?? 0) > 0);
  const [whole, setWhole] = useState(true);
  const [day, setDay] = useState(withDuty[0] ?? "");

  const open = () => {
    onClose();
    void openPdf("Duty sheet", () => DutyChartService.dutySheet(chartId, whole ? undefined : day));
  };

  return (
    <Modal isOpen onClose={onClose} className="m-4 max-w-[620px]">
      <div role="dialog" aria-modal="true" aria-label="Duty sheet" className="flex max-h-[90vh] flex-col gap-4 overflow-y-auto p-5 sm:p-6">
        <div className="pr-10">
          <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90">Duty sheet</h4>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            The sign-in register for the control room. Each session gets its own table of everyone on duty in it, with Block No, Reporting Time and Sign left blank to fill in on the
            day. Someone on duty in several sessions is on each of those tables.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button type="button" aria-pressed={whole} onClick={() => setWhole(true)} className={card(whole)}>
            <CalendarRange className={`mt-0.5 size-5 shrink-0 ${whole ? "text-brand-600 dark:text-brand-400" : "text-gray-400"}`} />
            <span>
              <span className="block text-sm font-medium text-gray-800 dark:text-white/90">Whole exam period</span>
              <span className="block text-sm text-gray-500 dark:text-gray-400">
                {withDuty.length} {withDuty.length === 1 ? "day" : "days"} in one PDF
              </span>
            </span>
          </button>
          <button type="button" aria-pressed={!whole} onClick={() => setWhole(false)} className={card(!whole)} disabled={withDuty.length === 0}>
            <CalendarDays className={`mt-0.5 size-5 shrink-0 ${!whole ? "text-brand-600 dark:text-brand-400" : "text-gray-400"}`} />
            <span>
              <span className="block text-sm font-medium text-gray-800 dark:text-white/90">One day</span>
              <span className="block text-sm text-gray-500 dark:text-gray-400">To print on the exam day</span>
            </span>
          </button>
        </div>

        {!whole && (
          <div role="radiogroup" aria-label="Day" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {days.map((d) => {
              const n = onDuty.get(d) ?? 0;
              const on = d === day;
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={n === 0}
                  onClick={() => setDay(d)}
                  className={`rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    on ? "border-brand-500 bg-brand-50 dark:border-brand-500/60 dark:bg-brand-500/10" : "border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/[0.03]"
                  }`}
                >
                  <span className="block text-sm font-medium text-gray-800 dark:text-white/90">
                    {weekdayShort(d)} {fullDate(d)}
                  </span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">{n === 0 ? "Nobody on duty" : `${n} on duty`}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={open} disabled={withDuty.length === 0 || (!whole && !day)} startIcon={<Printer className="size-4" />}>
            Open PDF
          </Button>
        </div>
      </div>
    </Modal>
  );
}
