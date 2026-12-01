import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown, CircleHelp, FileSpreadsheet, Plus, Undo2, Wand2 } from "lucide-react";
import Select from "../../../components/form/Select";
import Checkbox from "../../../components/form/input/Checkbox";
import Button from "../../../components/ui/button/Button";
import type { DutyChartDetail, DutyDay } from "../../../services/StaffLetterService";
import type { Staff } from "../../../services/StaffService";
import DutyAutoFillModal from "./DutyAutoFillModal";
import DutyByDate from "./DutyByDate";
import DutyDayModal from "./DutyDayModal";
import DutyGrid from "./DutyGrid";
import { dayLabel, defaultAutoFill, firstSlot, sessionText, weekdayShort } from "./dutyModel";
import type { AutoFillSettings, Cells, Ctx } from "./dutyModel";
import { FeatureButton, LetterSearch, MiniChoice } from "./LetterPageParts";
import { StepCard } from "./LetterSteps";

type Sub = "grid" | "date";

interface Props {
  chartId: string;
  days: DutyDay[];
  /** The people on the chart who are still in the staff list. */
  members: Staff[];
  cells: Cells;
  ctx: Ctx;
  edit: (fn: (cells: Cells) => Cells) => void;
  undo: () => void;
  canUndo: boolean;
  /** Sessions given per "date|M" or "date|A". */
  perSlot: Map<string, number>;
  duties: number;
  /** The chart's note for staff. */
  note: string | null;
  /** Opens the Excel window: download the chart as a sheet, or upload a filled-in one (its rows become the people and duties). */
  onExcel: () => void;
  /** After a day was added or its times changed: the chart as it now is. */
  onDaysSaved: (detail: DutyChartDetail) => void;
  footer: ReactNode;
}

/** Where the legend being open is remembered (this computer only). */
const LEGEND_KEY = "dutyChart.legendOpen";

/** One code of the legend, coloured like the cells of the grid. */
const LEGEND = [
  { code: "M", text: "Morning", tone: "duty" },
  { code: "A", text: "Afternoon", tone: "duty" },
  { code: "M/A", text: "Both", tone: "duty" },
  { code: "CC", text: "Chief Conductor", tone: "lead" },
  { code: "SS", text: "Senior Supervisor", tone: "lead" },
  { code: "IS", text: "Inspection Squad", tone: "squad" },
  { code: "US", text: "Understudy Supervisor", tone: "understudy" },
  { code: "O", text: "Other work", tone: "other" },
] as const;

const CHIP = {
  duty: { box: "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-300" },
  lead: { box: "border-warning-200 bg-warning-50 text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/15 dark:text-orange-300" },
  squad: { box: "border-success-200 bg-success-50 text-success-700 dark:border-success-500/30 dark:bg-success-500/15 dark:text-success-300" },
  understudy: { box: "border-blue-light-200 bg-blue-light-50 text-blue-light-700 dark:border-blue-light-500/30 dark:bg-blue-light-500/15 dark:text-blue-light-300" },
  other: { box: "border-gray-200 bg-gray-100 text-gray-700 dark:border-gray-700 dark:bg-white/[0.08] dark:text-gray-300" },
};

/** Step 3: give the duties. Only the people from step 2 are listed, as a grid (people by days) or one day and session at a time. */
export default function DutyMarkStep({ chartId, days, members, cells, ctx, edit, undo, canUndo, perSlot, duties, note, onExcel, onDaysSaved, footer }: Props) {
  const [sub, setSub] = useState<Sub>("grid");
  const [search, setSearch] = useState("");
  const [onlyDuty, setOnlyDuty] = useState(false);
  const [slotChoice, setSlotChoice] = useState("");
  const [hint, setHint] = useState("");
  /** The day box: open for a new day (empty date) or for the day whose heading was clicked. */
  const [dayBox, setDayBox] = useState<{ date: string } | null>(null);
  // Fill automatically: open or not, and the numbers and people last used (kept while the page is open).
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoSettings, setAutoSettings] = useState<AutoFillSettings | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The legend of the codes: shown unless hidden, and remembered on this computer.
  const [legendOpen, setLegendOpen] = useState(() => {
    try {
      return localStorage.getItem(LEGEND_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const toggleLegend = () =>
    setLegendOpen((open) => {
      try {
        localStorage.setItem(LEGEND_KEY, open ? "0" : "1");
      } catch {
        // Not remembered: it is only a convenience.
      }
      return !open;
    });

  const showHint = useCallback((text: string) => {
    setHint(text);
    clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(""), 4000);
  }, []);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? members.filter((s) => `${s.name} ${s.employeeCode ?? ""} ${s.department ?? ""} ${s.designation ?? ""}`.toLowerCase().includes(q)) : members;
  }, [members, search]);

  // The day and session of the By date view: the first one until another is chosen.
  const slot = slotChoice && days.some((d) => slotChoice.startsWith(d.date)) ? slotChoice : firstSlot(days);
  const slotOptions = days.flatMap((d) =>
    (["M", "A"] as const).map((s) => ({
      value: `${d.date}|${s}`,
      label: `${weekdayShort(d.date)} ${dayLabel(d.date)} · ${s === "M" ? sessionText("Morning", d.morning) : sessionText("Afternoon", d.afternoon)} (${perSlot.get(`${d.date}|${s}`) ?? 0} on duty)`,
    })),
  );
  const [slotDate, slotSession] = slot.split("|");
  const slotDay = ctx.dayByDate.get(slotDate);

  return (
    <StepCard
      number={3}
      title="Mark duties"
      hint={
        members.length === 0
          ? "Nobody is on duty yet."
          : `${members.length} ${members.length === 1 ? "person" : "people"} · ${duties} ${duties === 1 ? "duty" : "duties"}${note ? ` · Note for staff: ${note}` : ""}`
      }
      footer={footer}
      flush={
        <div className="border-t border-gray-100 dark:border-gray-800">
          {sub === "grid" ? (
            <>
              {/* One quiet strip: the legend (or a short message after a key press), the keys and the legend switch. */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-gray-100 px-4 py-2 sm:px-5 dark:border-gray-800">
                <span className="contents" aria-live="polite">
                  {hint ? (
                    <span className="text-sm font-medium text-warning-700 dark:text-orange-300">{hint}</span>
                  ) : (
                    legendOpen &&
                    LEGEND.map((l) => (
                      <span key={l.code} className="inline-flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
                        <span className={`rounded border px-1 py-0.5 text-[11px] leading-none font-semibold ${CHIP[l.tone].box}`}>{l.code}</span>
                        {l.text}
                      </span>
                    ))
                  )}
                </span>
                <span className="ml-auto inline-flex shrink-0 items-center gap-1">
                  <span
                    className="inline-flex cursor-help items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-gray-500 dark:text-gray-400"
                    title={
                      "Click a cell to give a duty, or use the keys:\n" +
                      "Arrow keys move · M, A or B (both) give a session · C, S, I, J or U set the role · Delete clears · Enter opens the cell · Ctrl+Z undoes."
                    }
                  >
                    <CircleHelp className="size-4" aria-hidden="true" />
                    Help
                  </span>
                  <button
                    type="button"
                    onClick={toggleLegend}
                    aria-expanded={legendOpen}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-gray-600 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:outline-hidden dark:text-gray-400 dark:hover:bg-white/[0.05]"
                  >
                    {legendOpen ? "Hide legend" : "Show legend"}
                    <ChevronDown className={`size-3.5 transition-transform ${legendOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                  </button>
                </span>
              </div>
              {members.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">No one on duty yet. Go back to step 2 to choose people, or use Excel to fill the chart from a sheet.</p>
              ) : shown.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">No one matches your search.</p>
              ) : (
                // The grid as a card of its own, a little in from the step's edges.
                <div className="p-3 sm:p-4">
                  <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
                    <DutyGrid days={days} staff={shown} cells={cells} ctx={ctx} onlyDuty={onlyDuty} edit={edit} undo={undo} onDay={(date) => setDayBox({ date })} onHint={showHint} />
                  </div>
                </div>
              )}
            </>
          ) : slotDay && (slotSession === "M" || slotSession === "A") ? (
            <DutyByDate day={slotDay} session={slotSession} staff={shown} cells={cells} ctx={ctx} edit={edit} />
          ) : (
            <p className="px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">Choose a day and session.</p>
          )}
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-4">
        <MiniChoice
          label="How to mark duties"
          value={sub}
          onChange={setSub}
          options={[
            { value: "grid", label: "Grid" },
            { value: "date", label: "By date" },
          ]}
        />
        <div className="w-full sm:w-60">
          <LetterSearch value={search} onChange={setSearch} placeholder="Name, ID or designation" label="Search the people on duty" />
        </div>
        {sub === "grid" ? (
          <Checkbox label="Only with duties" checked={onlyDuty} onChange={setOnlyDuty} />
        ) : (
          <div className="w-full sm:w-80">
            <Select label="Day and session" placeholder="Select Day and session" options={slotOptions} value={slot} onChange={setSlotChoice} />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 xl:ml-auto">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo the last change (Ctrl+Z)"
            aria-label="Undo the last change"
            className="inline-flex size-11 items-center justify-center rounded-lg bg-white text-gray-700 ring-1 ring-gray-300 transition ring-inset hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
          >
            <Undo2 className="size-4" aria-hidden="true" />
          </button>
          <Button size="sm" variant="outline" onClick={() => setDayBox({ date: "" })} startIcon={<Plus className="size-4" />} title="Add a day to the exam period. To change the times of a day, click its heading in the grid.">
            Add day
          </Button>
          <Button size="sm" variant="outline" onClick={onExcel} startIcon={<FileSpreadsheet className="size-4" />} title="Download the chart as an Excel sheet, or upload a filled-in sheet">
            Excel
          </Button>
          <FeatureButton
            onClick={() => setAutoOpen(true)}
            disabled={members.length === 0 || days.length === 0}
            icon={<Wand2 className="size-4" />}
            title={members.length === 0 ? "Choose the people in step 2 first" : "Say how many of each role a session needs; the duties are shared out at random but evenly"}
          >
            Fill automatically
          </FeatureButton>
        </div>
      </div>
      {autoOpen && (
        <DutyAutoFillModal
          chartId={chartId}
          days={days}
          members={members}
          roles={ctx.roles}
          cells={cells}
          settings={autoSettings ?? defaultAutoFill(ctx.roles)}
          onSettings={setAutoSettings}
          edit={edit}
          undo={undo}
          onClose={() => setAutoOpen(false)}
        />
      )}
      {dayBox && <DutyDayModal key={dayBox.date} chartId={chartId} days={days} date={dayBox.date || undefined} onClose={() => setDayBox(null)} onSaved={onDaysSaved} />}
    </StepCard>
  );
}
