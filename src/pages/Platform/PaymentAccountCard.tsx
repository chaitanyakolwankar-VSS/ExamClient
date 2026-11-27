import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import { CreditCard, Trash2 } from "lucide-react";
import ComponentCard from "../../components/common/ComponentCard";
import Input from "../../components/form/input/InputField";
import Select from "../../components/form/Select";
import Checkbox from "../../components/form/input/Checkbox";
import Button from "../../components/ui/button/Button";
import Alert from "../../components/ui/alert/Alert";
import { platformErrorMessage, platformService } from "../../services/platformService";
import type { PaymentAccountView } from "../../services/platformService";

interface Props {
  /** Null = the platform default account. */
  collegeId: string | null;
}

type Notice = { variant: "success" | "error" | "warning" | "info"; message: string };

interface FormState {
  provider: string;
  merchantId: string;
  isTestMode: boolean;
  isEnabled: boolean;
  secrets: Record<string, string>;
}

const TEST_PROVIDER = "TEST";

const blank = (): FormState => ({ provider: "", merchantId: "", isTestMode: true, isEnabled: true, secrets: {} });

/**
 * The payment gateway account students pay exam fees through. Secrets are stored encrypted and never shown
 * again: a blank secret keeps the saved one.
 */
export default function PaymentAccountCard({ collegeId }: Props) {
  const [view, setView] = useState<PaymentAccountView | null>(null);
  const [form, setForm] = useState<FormState>(blank);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const show = (v: PaymentAccountView) => {
    setView(v);
    setForm(
      v.exists
        ? { provider: v.provider ?? "", merchantId: v.merchantId ?? "", isTestMode: v.isTestMode, isEnabled: v.isEnabled, secrets: {} }
        : blank(),
    );
  };

  useEffect(() => {
    platformService
      .getPaymentAccount(collegeId)
      .then(show)
      .catch((err) => setNotice({ variant: "error", message: platformErrorMessage(err, "The payment gateway could not be loaded.") }));
  }, [collegeId]);

  if (!view) return notice ? <Alert variant={notice.variant} title="Payment gateway" message={notice.message} /> : null;

  const providerInfo = view.providers.find((p) => p.provider === form.provider);
  const isTest = form.provider === TEST_PROVIDER;

  const save = async () => {
    if (!providerInfo) {
      setNotice({ variant: "error", message: "Choose a gateway." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const secrets: Record<string, string> = {};
      for (const f of providerInfo.secretFields) secrets[f.key] = form.secrets[f.key] ?? "";
      show(
        await platformService.savePaymentAccount(collegeId, {
          provider: form.provider,
          merchantId: providerInfo.needsMerchantId ? form.merchantId.trim() : undefined,
          isTestMode: isTest ? true : form.isTestMode,
          isEnabled: form.isEnabled,
          secrets,
        }),
      );
      setNotice({ variant: "success", message: "Saved." });
    } catch (err) {
      setNotice({ variant: "error", message: platformErrorMessage(err, "The gateway could not be saved.") });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await Swal.fire({
      icon: "warning",
      title: collegeId ? "Remove this college's gateway?" : "Remove the platform default gateway?",
      text: collegeId
        ? view.defaultExists
          ? "Students will then pay through the platform default account."
          : "There is no platform default: students will not be able to pay online."
        : "Colleges without their own gateway will not be able to take online payments.",
      showCancelButton: true,
      confirmButtonText: "Remove",
    });
    if (!ok.isConfirmed) return;
    setBusy(true);
    try {
      await platformService.deletePaymentAccount(collegeId);
      show(await platformService.getPaymentAccount(collegeId));
      setNotice({ variant: "info", message: "Gateway removed." });
    } catch (err) {
      setNotice({ variant: "error", message: platformErrorMessage(err, "The gateway could not be removed.") });
    } finally {
      setBusy(false);
    }
  };

  const providerName = view.providers.find((p) => p.provider === view.provider)?.displayName ?? view.provider ?? "";
  const status = view.exists
    ? `Set up: ${providerName}${view.isTestMode ? " (test mode)" : ""}${view.isEnabled ? "" : ", switched off"}${
        view.updatedAt ? ` (changed ${new Date(view.updatedAt).toLocaleDateString()})` : ""
      }.`
    : collegeId
      ? view.defaultExists
        ? "Uses the platform default account."
        : "No gateway: students can't pay online."
      : "No default gateway: colleges without their own cannot take online payments.";

  return (
    <ComponentCard
      title={collegeId ? "Payment gateway (this college)" : "Payment gateway"}
      desc={
        collegeId
          ? "The account this college's students pay exam fees through. Leave it empty to use the platform default."
          : "Used by every college that has no gateway of its own."
      }
    >
      <p className={`flex items-center gap-2 text-sm ${view.exists || (collegeId && view.defaultExists) ? "text-gray-700 dark:text-gray-300" : "text-warning-600 dark:text-orange-400"}`}>
        <CreditCard className="size-4 shrink-0" aria-hidden="true" /> {status}
      </p>
      {!collegeId && view.exists && (
        <Alert
          variant="warning"
          title="Payment gateway"
          message="Money paid through the default account goes to that merchant's bank account. Use it for VIVA, or for colleges that agreed to it."
        />
      )}
      {notice && <Alert variant={notice.variant} title="Payment gateway" message={notice.message} />}

      {view.providers.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">No payment gateway is available on this server yet.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Select
              label="Gateway"
              placeholder="Choose a gateway"
              options={view.providers.map((p) => ({ value: p.provider, label: p.displayName }))}
              value={form.provider}
              onChange={(v) => setForm({ ...form, provider: v, secrets: {}, isTestMode: v === TEST_PROVIDER ? true : form.isTestMode })}
            />
            {providerInfo?.needsMerchantId && (
              <Input label="Merchant id" value={form.merchantId} onChange={(e) => setForm({ ...form, merchantId: e.target.value })} />
            )}
            {providerInfo?.secretFields.map((f) => (
              <Input
                key={f.key}
                label={f.label}
                type={f.isSecret ? "password" : "text"}
                placeholder={view.savedSecrets.includes(f.key) ? "Saved — leave blank to keep" : ""}
                value={form.secrets[f.key] ?? ""}
                onChange={(e) => setForm({ ...form, secrets: { ...form.secrets, [f.key]: e.target.value } })}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Checkbox label="Test mode (no real money)" checked={isTest || form.isTestMode} disabled={isTest} onChange={(v) => setForm({ ...form, isTestMode: v })} />
            <Checkbox label="On" checked={form.isEnabled} onChange={(v) => setForm({ ...form, isEnabled: v })} />
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
        {view.exists && (
          <Button variant="danger" onClick={remove} disabled={busy} startIcon={<Trash2 className="size-4" />}>
            Remove
          </Button>
        )}
        <Button onClick={save} disabled={busy || view.providers.length === 0 || !form.provider}>
          {busy ? "Saving…" : "Save gateway"}
        </Button>
      </div>
    </ComponentCard>
  );
}
