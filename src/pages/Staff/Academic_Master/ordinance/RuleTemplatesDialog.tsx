import { useEffect, useMemo, useState } from "react";
import { Modal } from "../../../../components/ui/modal";
import Button from "../../../../components/ui/button/Button";
import Alert from "../../../../components/ui/alert/Alert";
import Checkbox from "../../../../components/form/input/Checkbox";
import { OrdinanceService, type Rule } from "../../../../services/OrdinanceService";
import { RULE_TEMPLATES, describeAction, describeCondition, type RuleTemplate } from "./ruleTemplates";

interface Props {
  open: boolean;
  onClose: () => void;
  ruleSetId: string;
  existingRules: Rule[];
  onCreated: () => void;
}

const norm = (s: string) => s.trim().toLowerCase();

const RuleTemplatesDialog: React.FC<Props> = ({ open, onClose, ruleSetId, existingRules, onCreated }) => {
  const [template, setTemplate] = useState<RuleTemplate | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [switchOn, setSwitchOn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setTemplate(null);
      setPicked(new Set());
      setSwitchOn(false);
      setError("");
    }
  }, [open]);

  const existingNames = useMemo(() => new Set(existingRules.map((r) => norm(r.name))), [existingRules]);

  const choose = (t: RuleTemplate) => {
    setTemplate(t);
    // Rules that already exist start unticked so they are not added twice by accident.
    setPicked(new Set(t.rules.map((r, i) => (existingNames.has(norm(r.name)) ? -1 : i)).filter((i) => i >= 0)));
    setError("");
  };

  const toggle = (i: number, on: boolean) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(i);
      else next.delete(i);
      return next;
    });

  const add = async () => {
    if (!template || picked.size === 0) return;
    setSaving(true);
    setError("");
    let priority = existingRules.reduce((m, r) => Math.max(m, r.priority ?? 0), 0);
    let added = 0;
    try {
      for (let i = 0; i < template.rules.length; i++) {
        if (!picked.has(i)) continue;
        priority += 1;
        const res = await OrdinanceService.saveRule({
          ...template.rules[i],
          ruleSetId,
          priority,
          isEnabled: switchOn,
        });
        if (!res.success) throw new Error(res.message || "Could not add the rule.");
        added += 1;
      }
      onCreated();
      onClose();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not add the rules.";
      setError(added > 0 ? `${msg} ${added} rule(s) were added before this problem; check the list.` : msg);
      if (added > 0) onCreated();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={open} onClose={onClose} title="Ready-made rules" className="max-w-3xl p-5 sm:p-6">
      <div className="space-y-4">
        {error && <Alert variant="error" title="Not added" message={error} />}

        {!template ? (
          <>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Pick a ready-made set of rules to add to this rule set. You can choose which rules to add on the next step.
            </p>
            <ul className="space-y-3">
              {RULE_TEMPLATES.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => choose(t)}
                    className="w-full rounded-lg border border-gray-200 p-4 text-left hover:border-brand-500 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:hover:bg-gray-800"
                  >
                    <span className="block font-medium text-gray-800 dark:text-white/90">{t.name}</span>
                    <span className="mt-1 block text-sm text-gray-600 dark:text-gray-400">{t.description}</span>
                    <span className="mt-1 block text-xs text-gray-500">Where it came from: {t.source}</span>
                    <span className="mt-1 block text-xs text-gray-500">
                      {t.rules.length} {t.rules.length === 1 ? "rule" : "rules"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div>
              <h3 className="font-medium text-gray-800 dark:text-white/90">{template.name}</h3>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{template.description}</p>
              <p className="mt-1 text-xs text-gray-500">Where it came from: {template.source}</p>
            </div>

            <ul className="space-y-3">
              {template.rules.map((r, i) => {
                const exists = existingNames.has(norm(r.name));
                const id = `tpl-rule-${i}`;
                return (
                  <li key={i} className="rounded-lg border border-gray-200 p-3 dark:border-gray-700">
                    <Checkbox
                      id={id}
                      checked={picked.has(i)}
                      onChange={(c) => toggle(i, c)}
                      label={`${r.name}${r.ordinanceSymbol ? `  (symbol ${r.ordinanceSymbol})` : ""}`}
                    />
                    {exists && (
                      <p className="mt-1 text-xs font-medium text-warning-600" role="note">
                        A rule with this name already exists in this rule set. Adding it again will make a second copy.
                      </p>
                    )}
                    <div className="mt-2 pl-7 text-sm text-gray-700 dark:text-gray-300">
                      <p className="font-medium">When</p>
                      <ul className="list-disc pl-5">
                        {r.conditions.map((c, ci) => (
                          <li key={ci}>{describeCondition(c)}</li>
                        ))}
                      </ul>
                      <p className="mt-1 font-medium">Then</p>
                      <ul className="list-disc pl-5">
                        {r.actions.map((a, ai) => (
                          <li key={ai}>{describeAction(a)}</li>
                        ))}
                      </ul>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div>
              <Checkbox id="tpl-switch-on" checked={switchOn} onChange={setSwitchOn} label="Switch them on now" />
              <p className="mt-1 pl-7 text-xs text-gray-500">
                Left unticked, the rules are added switched off so you can test them on a student first.
              </p>
            </div>
          </>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          {template && (
            <Button variant="outline" onClick={() => setTemplate(null)} disabled={saving}>
              Back
            </Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          {template && (
            <Button onClick={add} disabled={saving || picked.size === 0}>
              {saving ? "Adding…" : `Add ${picked.size} ${picked.size === 1 ? "rule" : "rules"}`}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default RuleTemplatesDialog;
