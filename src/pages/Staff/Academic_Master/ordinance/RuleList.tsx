import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, LayoutTemplate, Pencil, Plus, Trash2 } from "lucide-react";
import Swal from "sweetalert2";
import { OrdinanceService } from "../../../../services/OrdinanceService";
import type { Rule } from "../../../../services/OrdinanceService";
import { ActionButton, ToggleSwitch } from "./ui";
import { MAX_RULE_NAME_LENGTH, buildRuleSummary, sortRules } from "./ruleHelpers";
import type { RuleMetadata } from "./ruleHelpers";

export type PageAlert = { variant: "success" | "warning" | "error"; title: string; message: string };

interface Props {
  ruleSetName: string;
  rules: Rule[];
  meta: RuleMetadata;
  onAdd: () => void;
  onTemplates: () => void;
  onEdit: (rule: Rule) => void;
  /** Reloads the rules from the server. */
  onChanged: () => Promise<void>;
  onAlert: (alert: PageAlert) => void;
}

const apiMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

/** The rules of a rule set as cards, in the order the engine runs them. */
export default function RuleList({ ruleSetName, rules, meta, onAdd, onTemplates, onEdit, onChanged, onAlert }: Props) {
  const ordered = useMemo(() => sortRules(rules), [rules]);
  const [busy, setBusy] = useState<string | null>(null); // rule id being toggled, or "order"
  const refocus = useRef<{ ruleId: string; dir: "up" | "down" } | null>(null);

  // After a move the card sits at a new place; put keyboard focus back on the button that was used.
  useEffect(() => {
    const target = refocus.current;
    if (!target || busy) return;
    refocus.current = null;
    const pick = (dir: string) =>
      document.querySelector<HTMLButtonElement>(`[data-move="${target.ruleId}-${dir}"]:not(:disabled)`);
    (pick(target.dir) ?? pick(target.dir === "up" ? "down" : "up"))?.focus();
  }, [ordered, busy]);

  const fail = async (title: string, error: unknown, fallback: string) => {
    onAlert({ variant: "error", title, message: apiMessage(error) || fallback });
    await onChanged(); // show what the server really has
  };

  /** Saves the rules whose priority differs from the one given. */
  const savePriorities = async (pairs: { r: Rule; priority: number }[]) => {
    await Promise.all(
      pairs
        .filter(({ r, priority }) => r.priority !== priority)
        .map(async ({ r, priority }) => {
          const res = await OrdinanceService.updateRule({ ...r, priority });
          if (!res.success) throw new Error(res.message || "Could not save the new order.");
        }),
    );
  };

  /** Numbers the list 1..n and saves what changed. */
  const saveOrder = (list: Rule[]) => savePriorities(list.map((r, i) => ({ r, priority: i + 1 })));

  const move = async (index: number, dir: "up" | "down") => {
    const to = dir === "up" ? index - 1 : index + 1;
    if (to < 0 || to >= ordered.length || busy) return;
    const list = [...ordered];
    [list[index], list[to]] = [list[to], list[index]];
    refocus.current = { ruleId: list[to].ruleId ?? "", dir };
    setBusy("order");
    try {
      await saveOrder(list);
      await onChanged();
    } catch (e) {
      await fail("Could not reorder", e, "The new order could not be saved.");
    } finally {
      setBusy(null);
    }
  };

  const toggle = async (rule: Rule, isEnabled: boolean) => {
    if (!rule.ruleId || busy) return;
    setBusy(rule.ruleId);
    try {
      const res = await OrdinanceService.updateRule({ ...rule, isEnabled });
      if (!res.success) throw new Error(res.message);
      await onChanged();
    } catch (e) {
      await fail("Could not save", e, `Could not ${isEnabled ? "enable" : "disable"} "${rule.name}".`);
    } finally {
      setBusy(null);
    }
  };

  const duplicate = async (rule: Rule, index: number) => {
    if (busy) return;
    setBusy("order");
    try {
      // The copy takes place index + 2; everything after the original shifts down one.
      await savePriorities(ordered.map((r, i) => ({ r, priority: i <= index ? i + 1 : i + 2 })));
      const copy: Rule = {
        ...rule,
        ruleId: undefined,
        name: `${rule.name} (copy)`.slice(0, MAX_RULE_NAME_LENGTH),
        isEnabled: false,
        priority: index + 2,
        conditions: rule.conditions.map((c) => ({ ...c, conditionId: undefined, ruleId: undefined })),
        actions: rule.actions.map((a) => ({ ...a, actionId: undefined, ruleId: undefined })),
      };
      const res = await OrdinanceService.saveRule(copy);
      if (!res.success) throw new Error(res.message || "Could not copy the rule.");
      onAlert({ variant: "success", title: "Copied", message: `"${copy.name}" was added below the original and is switched off.` });
      await onChanged();
    } catch (e) {
      await fail("Could not copy", e, "The rule could not be copied.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async (rule: Rule) => {
    if (!rule.ruleId || busy) return;
    const result = await Swal.fire({
      title: "Delete this rule?",
      text: `"${rule.name}" will be deleted and cannot be brought back. Results must be reprocessed for this to take effect.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Yes, delete it",
    });
    if (!result.isConfirmed) return;
    setBusy("order");
    try {
      const res = await OrdinanceService.deleteRule(rule.ruleId);
      if (!res.success) throw new Error(res.message);
      onAlert({ variant: "success", title: "Deleted", message: `"${rule.name}" was deleted. Reprocess results for it to take effect.` });
      await onChanged();
    } catch (e) {
      await fail("Could not delete", e, `Could not delete "${rule.name}".`);
    } finally {
      setBusy(null);
    }
  };

  const locked = busy !== null;

  return (
    <div className="mt-8 border-t pt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Rules for “{ruleSetName}”</h3>
        <div className="flex flex-wrap items-center gap-2">
          <ActionButton onClick={onTemplates} label="Add rules from a template" disabled={locked} className="py-2.5 text-sm">
            <LayoutTemplate className="h-4 w-4" aria-hidden="true" /> Add from a template
          </ActionButton>
          <button
            type="button"
            onClick={onAdd}
            disabled={locked}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add New Rule
          </button>
        </div>
      </div>

      <p className="mb-4 text-sm text-gray-600 dark:text-gray-400">
        Rules run from top to bottom. Each rule checks the student&apos;s marks as they are after the rules above it.
      </p>
      <p role="status" aria-live="polite" className="mb-2 min-h-5 text-xs text-gray-500">
        {busy ? "Saving…" : ""}
      </p>

      {ordered.length === 0 ? (
        <p className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
          No rules yet. Use “Add New Rule” or “Add from a template”.
        </p>
      ) : (
        <ol className="space-y-3" aria-label="Rules in the order they run">
          {ordered.map((rule, i) => (
            <li
              key={rule.ruleId ?? `${rule.name}-${i}`}
              className={`rounded-xl border p-4 ${rule.isEnabled ? "border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]" : "border-gray-200 bg-gray-50 opacity-80 dark:border-gray-800 dark:bg-white/[0.01]"}`}
            >
              <div className="flex flex-wrap items-start gap-3">
                <span
                  aria-label={`Step ${i + 1}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white"
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="break-words font-semibold text-gray-800 dark:text-white/90">{rule.name}</h4>
                    {rule.ordinanceSymbol && (
                      <span
                        title="Symbol printed on the result"
                        className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700 dark:bg-white/10 dark:text-gray-300"
                      >
                        {rule.ordinanceSymbol}
                      </span>
                    )}
                    {rule.stopOnSuccess && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Stops later rules</span>
                    )}
                    {!rule.isEnabled && <span className="rounded bg-gray-200 px-2 py-0.5 text-xs text-gray-700">Off</span>}
                  </div>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{buildRuleSummary(rule, meta)}</p>
                </div>
                <ToggleSwitch
                  label={`${rule.isEnabled ? "Disable" : "Enable"} rule ${rule.name}`}
                  showLabel={false}
                  checked={rule.isEnabled}
                  disabled={locked}
                  onChange={(v) => toggle(rule, v)}
                />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 pl-11">
                <ActionButton tone="blue" label={`Edit rule ${rule.name}`} onClick={() => onEdit(rule)} disabled={locked}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                </ActionButton>
                <ActionButton label={`Duplicate rule ${rule.name}`} onClick={() => duplicate(rule, i)} disabled={locked}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Duplicate
                </ActionButton>
                <ActionButton tone="red" label={`Delete rule ${rule.name}`} onClick={() => remove(rule)} disabled={locked}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                </ActionButton>
                <span className="mx-1 hidden h-5 border-l border-gray-300 sm:inline-block" aria-hidden="true" />
                <ActionButton
                  label={`Move ${rule.name} up`}
                  dataMove={`${rule.ruleId}-up`}
                  onClick={() => move(i, "up")}
                  disabled={locked || i === 0}
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> Move up
                </ActionButton>
                <ActionButton
                  label={`Move ${rule.name} down`}
                  dataMove={`${rule.ruleId}-down`}
                  onClick={() => move(i, "down")}
                  disabled={locked || i === ordered.length - 1}
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" /> Move down
                </ActionButton>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
