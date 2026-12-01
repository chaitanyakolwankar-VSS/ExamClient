import { Plus, Trash2 } from "lucide-react";
import Button from "../../../components/ui/button/Button";

interface GraceChartRow {
  upTo: number | null;
  marks: number;
}

/** The standard Mumbai University grace chart (by subject marks). */
const MUMBAI_GRACE_CHART: GraceChartRow[] = [
  { upTo: 50, marks: 2 },
  { upTo: 100, marks: 3 },
  { upTo: 150, marks: 4 },
  { upTo: 200, marks: 5 },
  { upTo: 250, marks: 6 },
  { upTo: 300, marks: 7 },
  { upTo: 350, marks: 8 },
  { upTo: 400, marks: 9 },
  { upTo: null, marks: 10 },
];

/** Parses the stored chart text; returns null when there is no (valid) chart. */
const parseGraceChart = (text: string | null | undefined): GraceChartRow[] | null => {
  if (!text || !text.trim()) return null;
  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) return null;
    return parsed.map((r) => ({
      upTo: r?.upTo === null || r?.upTo === undefined ? null : Number(r.upTo),
      marks: Number(r?.marks) || 0,
    }));
  } catch {
    return null;
  }
};

/** Serialises rows for the API; an empty chart becomes null. */
const serializeGraceChart = (rows: GraceChartRow[] | null): string | null =>
  rows && rows.length > 0 ? JSON.stringify(rows) : null;

const numInput =
  "h-9 w-24 rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-800 focus:border-brand-500 focus:outline-none dark:bg-gray-900 dark:text-white/90";

interface Props {
  value: string | null | undefined;
  onChange: (next: string | null) => void;
}

export default function GraceChartEditor({ value, onChange }: Props) {
  const rows = parseGraceChart(value);
  // Stored text that is not a readable chart: keep it visible rather than silently dropping it.
  const unreadable = !!value && value.trim() !== "" && rows === null;

  const commit = (next: GraceChartRow[] | null) => onChange(serializeGraceChart(next));

  // "Above" must stay last: keep the open-ended row at the end.
  const normalise = (next: GraceChartRow[]) => [
    ...next.filter((r) => r.upTo !== null),
    ...next.filter((r) => r.upTo === null).slice(0, 1),
  ];

  const updateRow = (i: number, patch: Partial<GraceChartRow>) =>
    commit((rows ?? []).map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const hasAbove = !!rows?.some((r) => r.upTo === null);

  return (
    <div className="rounded-md border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900">
      <h5 className="text-sm font-medium text-gray-700 dark:text-gray-300">Grace by subject marks (chart)</h5>
      <p className="mt-1 text-xs text-gray-500">
        Grace marks allowed depend on how many marks the subject is out of. When a chart is set, it replaces the
        per-head/subject limit fields.
      </p>
      {unreadable && (
        <p className="mt-2 text-xs text-amber-700" role="alert">
          The stored chart could not be read. Use the standard chart or remove it to start again.
        </p>
      )}
      {rows && rows.length > 0 && (
        <ul className="mt-3 space-y-2">
          {rows.map((r, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              {r.upTo === null ? (
                <span className="w-[8.5rem]">Above (last row)</span>
              ) : (
                <>
                  <span>Up to</span>
                  <input
                    type="number"
                    min={0}
                    aria-label={`Row ${i + 1}: up to marks`}
                    className={numInput}
                    value={r.upTo}
                    onChange={(e) => updateRow(i, { upTo: parseFloat(e.target.value) || 0 })}
                  />
                  <span>marks</span>
                </>
              )}
              <span aria-hidden="true">→</span>
              <input
                type="number"
                min={0}
                aria-label={`Row ${i + 1}: grace marks`}
                className={numInput}
                value={r.marks}
                onChange={(e) => updateRow(i, { marks: parseFloat(e.target.value) || 0 })}
              />
              <span>grace marks</span>
              <button
                type="button"
                aria-label={`Remove chart row ${i + 1}`}
                onClick={() => commit(rows.filter((_, idx) => idx !== i))}
                className="p-1 text-red-500 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" className="text-xs" onClick={() => commit(MUMBAI_GRACE_CHART)}>
          Use the standard Mumbai University chart
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-xs"
          onClick={() => {
            const base = rows ?? [];
            const lastUpTo = base.filter((r) => r.upTo !== null).map((r) => r.upTo as number);
            const next = (lastUpTo.length ? Math.max(...lastUpTo) : 0) + 50;
            commit(normalise([...base, { upTo: next, marks: 0 }]));
          }}
        >
          <Plus className="mr-1 h-3 w-3" /> Add row
        </Button>
        {!hasAbove && rows && rows.length > 0 && (
          <Button
            size="sm"
            variant="outline"
            className="text-xs"
            onClick={() => commit(normalise([...rows, { upTo: null, marks: 0 }]))}
          >
            Add "Above" row
          </Button>
        )}
        {(rows || unreadable) && (
          <Button size="sm" variant="outline" className="border-red-800 text-xs text-red-800" onClick={() => onChange(null)}>
            Remove chart
          </Button>
        )}
      </div>
    </div>
  );
}
