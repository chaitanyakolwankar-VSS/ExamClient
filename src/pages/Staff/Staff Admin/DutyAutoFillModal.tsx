import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Shuffle, X } from "lucide-react";
import { Modal } from "../../../components/ui/modal";
import Button from "../../../components/ui/button/Button";
import Checkbox from "../../../components/form/input/Checkbox";
import { DutyChartService } from "../../../services/StaffLetterService";
import type { DutyAutoFillResult, DutyDay, DutyEntry } from "../../../services/StaffLetterService";
import type { Staff } from "../../../services/StaffService";
import { cellsFromEntries, entriesFromCells, isTeaching } from "./dutyModel";
import type { AutoFillSettings, Cells } from "./dutyModel";
import { apiReason } from "./letterHelpers";

const isNonTeachingRole = (role: string) => /non/i.test(role);

/** The sessions of the days, counted as the server does: those with a time; both when a day has no time at all. */
const sessionCount = (days: DutyDay[]) => days.reduce((n, d) => n + (d.morning && d.afternoon ? 2 : d.morning || d.afternoon ? 1 : 2), 0);

/** The chart with the members' rows replaced by the filled plan. */
function withPlan(cells: Cells, entries: DutyEntry[], memberIds: string[]): Cells {
  const planned = cellsFromEntries(entries);
  const next: Cells = { ...cells };
  for (const id of memberIds) {
    if (planned[id]) next[id] = planned[id];
    else delete next[id];
  }
  return next;
}

const numberInput =
  "h-9 w-20 rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-800 focus:border-brand-300 focus:ring-3 focus:ring-brand-500/20 focus:outline-hidden dark:border-gray-700 dark:text-white/90";

/** The people picked for one role: chips, and a searchable list to pick more. */
function PeoplePick({ role, options, value, onChange }: { role: string; options: Staff[]; value: string[]; onChange: (ids: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const byId = useMemo(() => new Map(options.map((s) => [s.staffId, s])), [options]);
  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();
    return text ? options.filter((s) => `${s.name} ${s.employeeCode ?? ""} ${s.designation ?? ""}`.toLowerCase().includes(text)) : options;
  }, [options, q]);
  const chosen = new Set(value);

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-1.5">
        {value.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-gray-50 py-0.5 pr-1 pl-2.5 text-sm text-gray-700 dark:border-gray-700 dark:bg-white/[0.05] dark:text-gray-300">
            {byId.get(id)?.name ?? "Someone"}
            <button type="button" onClick={() => onChange(value.filter((v) => v !== id))} aria-label={`Take ${byId.get(id)?.name ?? "this person"} off ${role}`} className="rounded-full p-0.5 text-gray-500 hover:bg-gray-200 hover:text-gray-700 dark:hover:bg-white/10">
              <X className="size-3.5" />
            </button>
          </span>
        ))}
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="rounded-md px-1.5 py-0.5 text-sm font-medium text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10">
          {open ? "Close list" : value.length > 0 ? "+ Pick more" : "+ Pick people"}
        </button>
      </div>
      {open && (
        <div className="mt-2 rounded-lg border border-gray-200 dark:border-gray-700">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, ID or designation"
            aria-label={`Search people for ${role}`}
            className="h-9 w-full rounded-t-lg border-b border-gray-200 bg-transparent px-3 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-hidden dark:border-gray-700 dark:text-white/90"
          />
          <ul className="max-h-44 overflow-y-auto py-1">
            {shown.length === 0 && <li className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">Nobody to pick.</li>}
            {shown.map((s) => (
              <li key={s.staffId} className="px-3 py-1">
                <Checkbox
                  label={`${s.name}${s.designation ? ` · ${s.designation}` : ""}`}
                  checked={chosen.has(s.staffId)}
                  onChange={(on) => onChange(on ? [...value, s.staffId] : value.filter((v) => v !== s.staffId))}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

interface Props {
  chartId: string;
  days: DutyDay[];
  /** The people from step 2: the only ones given duties. */
  members: Staff[];
  /** The roles, highest first. */
  roles: string[];
  cells: Cells;
  settings: AutoFillSettings;
  onSettings: (settings: AutoFillSettings) => void;
  edit: (fn: (cells: Cells) => Cells) => void;
  undo: () => void;
  onClose: () => void;
}

/**
 * Fill automatically, an add-on to marking by hand: how many of each role every session needs and, if wanted, who takes a
 * role. The places are shared out at random but evenly, up to a limit per person. The grid fills in unsaved: it can be
 * changed, undone (Undo) or drawn again (Shuffle again) and is saved as usual.
 */
export default function DutyAutoFillModal({ chartId, days, members, roles, cells, settings, onSettings, edit, undo, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<DutyAutoFillResult | null>(null);
  // The chart before the first fill: a new draw starts again from it.
  const [base, setBase] = useState<Cells | null>(null);
  const [showShort, setShowShort] = useState(false);

  const memberIds = useMemo(() => members.map((m) => m.staffId), [members]);
  const sessions = sessionCount(days);
  const set = (patch: Partial<AutoFillSettings>) => onSettings({ ...settings, ...patch });
  const count = (role: string) => Math.max(0, Math.floor(Number(settings.counts[role] ?? "0") || 0));
  const picked = (role: string) => (settings.people[role] ?? []).filter((id) => memberIds.includes(id));
  const pickedAnywhere = useMemo(() => new Set(roles.flatMap((r) => settings.people[r] ?? [])), [roles, settings.people]);

  /** About how many duties each person of a role gets with these numbers; null = nobody can take the role. */
  const share = (role: string) => {
    const per = count(role);
    if (per === 0) return undefined;
    const own = picked(role).length;
    const teaching = !isNonTeachingRole(role);
    const free = members.filter((m) => !pickedAnywhere.has(m.staffId) && isTeaching(m) === teaching).length;
    const pool = own >= per ? own : own + free;
    return pool === 0 ? null : Math.ceil((per * sessions) / pool);
  };

  const max = settings.max.trim() === "" ? null : Math.floor(Number(settings.max));
  const badMax = max !== null && (!Number.isFinite(max) || max < 1);
  const nothingAsked = roles.every((r) => count(r) === 0);

  const run = async (again: boolean) => {
    const from = again && base ? base : cells;
    setBusy(true);
    setError("");
    try {
      const keep = new Set(memberIds);
      const r = await DutyChartService.autoFill(chartId, {
        members: memberIds,
        entries: entriesFromCells(from, (id) => keep.has(id)),
        roles: roles.map((role) => ({ role, perSession: count(role), people: picked(role) })),
        maxPerPerson: max,
        oneSessionPerDay: settings.oneADay,
        keepMarked: settings.keep,
        seed: Math.floor(Math.random() * 2147483647),
      });
      if (again && base) undo();
      edit((cs) => withPlan(cs, r.entries, memberIds));
      setBase(from);
      setResult(r);
    } catch (err) {
      setError(apiReason(err, "The duties could not be filled. Try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={() => !busy && onClose()} className="m-4 max-w-[880px]">
      <div role="dialog" aria-modal="true" aria-label="Fill duties automatically" className="flex max-h-[90vh] flex-col gap-4 overflow-y-auto p-5 sm:p-6">
        <div className="pr-10">
          <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90">Fill duties automatically</h4>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {sessions} {sessions === 1 ? "session" : "sessions"} · {members.length} {members.length === 1 ? "person" : "people"} · shared at random, evenly
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
          <div className="hidden grid-cols-[12rem_7rem_minmax(0,1fr)] gap-3 border-b border-gray-200 bg-gray-50 px-4 py-2 text-xs font-medium tracking-wider text-gray-500 uppercase sm:grid dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
            <span>Role</span>
            <span>Per session</span>
            <span title="Optional. People picked for a role only take that role, in turns. Empty: anyone not picked for another role.">People (optional)</span>
          </div>
          {roles.map((role) => {
            const nonTeaching = isNonTeachingRole(role);
            const options = members.filter((m) => isTeaching(m) !== nonTeaching && !(pickedAnywhere.has(m.staffId) && !(settings.people[role] ?? []).includes(m.staffId)));
            const each = share(role);
            return (
              <div key={role} className="grid grid-cols-1 gap-2 border-b border-gray-100 px-4 py-3 last:border-b-0 sm:grid-cols-[12rem_7rem_minmax(0,1fr)] sm:items-start sm:gap-3 dark:border-gray-800">
                <div className="pt-1.5">
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">{role}</p>
                  {each !== undefined && (
                    <p className={`text-xs ${each === null ? "text-error-600 dark:text-error-400" : "text-gray-500 dark:text-gray-400"}`}>
                      {each === null ? `Nobody ${nonTeaching ? "non-teaching" : "teaching"} to take it` : `About ${each} each`}
                    </p>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  max={200}
                  inputMode="numeric"
                  value={settings.counts[role] ?? "0"}
                  onChange={(e) => set({ counts: { ...settings.counts, [role]: e.target.value } })}
                  aria-label={`${role} per session`}
                  className={numberInput}
                />
                <div className="pt-1">
                  <PeoplePick role={role} options={options} value={picked(role)} onChange={(ids) => set({ people: { ...settings.people, [role]: ids } })} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            Most duties per person
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={settings.max}
              onChange={(e) => set({ max: e.target.value })}
              placeholder="No limit"
              aria-invalid={badMax}
              className={`${numberInput} w-28 ${badMax ? "border-error-400" : ""}`}
            />
          </label>
          <Checkbox label="One session a day per person" checked={settings.oneADay} onChange={(oneADay) => set({ oneADay })} />
          <Checkbox label="Keep duties already marked" checked={settings.keep} onChange={(keep) => set({ keep })} />
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
            {error}
          </p>
        )}

        {result && (
          <div role="status" className="text-sm text-gray-700 dark:text-gray-300">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {result.short.length > 0 ? <AlertTriangle className="size-4 text-warning-500" aria-hidden="true" /> : <CheckCircle2 className="size-4 text-success-500" aria-hidden="true" />}
              <span>
                Filled {result.filled} of {result.wanted}
                {result.fewest !== null && result.most !== null && ` · ${result.fewest === result.most ? `${result.most} each` : `${result.fewest}–${result.most} each`}`} · check the grid, then Save
              </span>
              {result.short.length > 0 && (
                <button type="button" onClick={() => setShowShort((s) => !s)} aria-expanded={showShort} className="font-medium text-warning-700 hover:underline dark:text-orange-300">
                  {result.short.length} not filled · {showShort ? "Hide" : "Show"}
                </button>
              )}
            </p>
            {showShort && result.short.length > 0 && (
              <ul className="mt-2 max-h-32 overflow-y-auto rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">
                {result.short.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          {result ? (
            <>
              <Button variant="outline" onClick={() => run(true)} disabled={busy || nothingAsked || badMax} startIcon={<Shuffle className="size-4" />} title="A new random draw with the numbers above">
                {busy ? "Filling…" : "Shuffle again"}
              </Button>
              <Button onClick={onClose} disabled={busy}>
                Done
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onClose} disabled={busy}>
                Cancel
              </Button>
              <Button onClick={() => run(false)} disabled={busy || nothingAsked || badMax || members.length === 0}>
                {busy ? "Filling…" : "Fill"}
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
