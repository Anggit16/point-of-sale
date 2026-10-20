"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  Loader2,
  Percent,
  Plus,
  ReceiptText,
  RotateCcw,
  Save,
  TriangleAlert,
  X,
} from "lucide-react";
import AuthGuard from "@/components/AuthGuard";
import AppShell from "@/components/AppShell";
import { useSettingsStore, type StoreSettings } from "@/store/useSettingsStore";
import { useAuthStore } from "@/store/useAuthStore";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-500">
        {label}
      </label>
      {children}
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
        <Icon className="h-4 w-4" />
      </span>
      <div>
        <h2 className="text-sm font-bold text-slate-800">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-400">{description}</p>
      </div>
    </div>
  );
}

/**
 * Settings page (ADMIN ONLY) — store profile, tax rate and receipt message.
 * Changes apply instantly across the app and persist to the API.
 */
export default function SettingsPage() {
  const settings = useSettingsStore((s) => s.settings);
  const loading = useSettingsStore((s) => s.loading);
  const hydrate = useSettingsStore((s) => s.hydrate);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const resetDemo = useAuthStore((s) => s.resetDemo);

  const [form, setForm] = useState<StoreSettings>(settings);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // Transient box for typing a new discount percentage before "Add preset".
  const [presetInput, setPresetInput] = useState("");
  // True while the form has unsaved edits. Background refreshes (DataSync
  // polling / refocus) must NOT overwrite what the user is typing, so the
  // sync-from-store effect below is skipped while this is set.
  const [dirty, setDirty] = useState(false);

  // Load settings from the API on mount.
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Re-sync the form from the server — but only when the user has no
  // unsaved edits, otherwise a silent background poll would wipe them.
  useEffect(() => {
    if (!dirty) setForm(settings);
  }, [settings, dirty]);

  const set = <K extends keyof StoreSettings>(
    key: K,
    value: StoreSettings[K],
  ) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setSaved(false);
    setError("");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    const result = await updateSettings({
      ...form,
      taxPct: Math.min(100, Math.max(0, Number(form.taxPct) || 0)),
    });
    setSaving(false);
    if (result.ok) {
      setSaved(true);
      setDirty(false);
      return;
    }
    // Never fail silently — surface the server's message inline.
    setError(result.error ?? "Failed to save settings. Please try again.");
  };

  const exampleTax = (100 * form.taxPct) / 100;

  const addPreset = () => {
    const value = Math.min(100, Math.max(1, Math.round(Number(presetInput) || 0)));
    if (!value) return;
    if (form.discountPresets.includes(value)) {
      setPresetInput("");
      return;
    }
    set("discountPresets", [...form.discountPresets, value].sort((a, b) => a - b));
    setPresetInput("");
  };

  const removePreset = (value: number) => {
    set("discountPresets", form.discountPresets.filter((p) => p !== value));
  };

  return (
    <AuthGuard roles={["admin"]}>
      <AppShell>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto max-w-2xl space-y-5">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Settings</h1>
              <p className="mt-1 text-sm text-slate-500">
                Store configuration — changes apply instantly across the app.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Store profile */}
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <SectionHeader
                  icon={Building2}
                  title="Store profile"
                  description="Shown on the sidebar and used on receipts."
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Store name">
                    <input
                      value={form.storeName}
                      onChange={(e) => set("storeName", e.target.value)}
                      placeholder="Vendly Store"
                      disabled={saving}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Tagline">
                    <input
                      value={form.tagline}
                      onChange={(e) => set("tagline", e.target.value)}
                      placeholder="Point of Sale"
                      disabled={saving}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Address">
                    <input
                      value={form.address}
                      onChange={(e) => set("address", e.target.value)}
                      placeholder="Jln. Contoh No. 1"
                      disabled={saving}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Phone">
                    <input
                      value={form.phone}
                      onChange={(e) => set("phone", e.target.value)}
                      placeholder="+62 812 3456 7890"
                      disabled={saving}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </section>

              {/* Tax */}
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <SectionHeader
                  icon={ReceiptText}
                  title="Tax"
                  description="Applied to the discounted subtotal at checkout."
                />
                <div className="flex items-end gap-4">
                  <div className="relative w-40">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={form.taxPct}
                      onChange={(e) => set("taxPct", Number(e.target.value))}
                      aria-label="Tax percentage"
                      disabled={saving}
                      className={`${inputClass} pr-8`}
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      %
                    </span>
                  </div>
                  <p className="pb-2.5 text-sm text-slate-500">
                    Example: a {formatCurrency(100)} sale →{" "}
                    {formatCurrency(exampleTax)} tax
                  </p>
                </div>
              </section>

              {/* Discount */}
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <SectionHeader
                  icon={Percent}
                  title="Discount"
                  description="Cashiers pick from these presets at the POS. Turn off to disable discounts entirely."
                />
                {/* Master on/off switch */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-700">
                      Discounts enabled
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      When off, the POS hides the discount row and the server
                      rejects any discount.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.discountEnabled}
                    aria-label="Discounts enabled"
                    onClick={() => set("discountEnabled", !form.discountEnabled)}
                    disabled={saving}
                    className={cn(
                      "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50",
                      form.discountEnabled ? "bg-blue-600" : "bg-slate-300",
                    )}
                  >
                    <span
                      className={cn(
                        "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                        form.discountEnabled ? "translate-x-5" : "translate-x-0.5",
                      )}
                    />
                  </button>
                </div>

                {/* Preset percentages */}
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500">
                    Preset percentages
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {form.discountPresets.length === 0 && (
                      <span className="text-xs text-slate-400">
                        No presets yet — add one below.
                      </span>
                    )}
                    {form.discountPresets.map((value) => (
                      <span
                        key={value}
                        className="flex items-center gap-1 rounded-lg bg-blue-50 py-1 pl-2.5 pr-1.5 text-sm font-semibold text-blue-700"
                      >
                        {value}%
                        <button
                          type="button"
                          aria-label={`Remove ${value}% preset`}
                          onClick={() => removePreset(value)}
                          disabled={saving}
                          className="rounded p-0.5 text-blue-400 transition hover:bg-blue-100 hover:text-blue-600 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                  {/* Add a new preset */}
                  <div className="mt-3 flex items-center gap-2">
                    <div className="relative w-32">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={presetInput}
                        onChange={(e) => setPresetInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addPreset();
                          }
                        }}
                        placeholder="e.g. 10"
                        disabled={saving}
                        aria-label="New discount percentage"
                        className={`${inputClass} pr-8`}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                        %
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={addPreset}
                      disabled={saving || !presetInput.trim()}
                      className="flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-600 disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      Add preset
                    </button>
                  </div>
                </div>
              </section>

              {/* Receipt */}
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <SectionHeader
                  icon={ReceiptText}
                  title="Receipt"
                  description="Message printed at the bottom of every receipt."
                />
                <Field label="Footer message">
                  <textarea
                    value={form.receiptFooter}
                    onChange={(e) => set("receiptFooter", e.target.value)}
                    rows={2}
                    placeholder="Thank you for your purchase!"
                    disabled={saving}
                    className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-600/10 disabled:opacity-50"
                  />
                </Field>
              </section>

              {/* Save failure — never fail silently */}
              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}

              {/* Save */}
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={saving || loading}
                  className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-sm shadow-blue-600/30 transition hover:bg-blue-700 active:scale-[0.99] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {saving ? "Saving..." : "Save changes"}
                </button>
                {saved && (
                  <span className="text-sm font-medium text-emerald-600">
                    Saved — applied everywhere
                  </span>
                )}
              </div>
            </form>

            {/* Danger zone */}
            <section className="rounded-2xl border border-red-200 bg-red-50 p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-red-700">
                <TriangleAlert className="h-4 w-4" />
                Danger zone
              </h2>
              <p className="mt-1 text-xs text-red-500">
                Erase all demo data (users, products, orders, settings) and
                restore the original demo state.
              </p>
              <button
                onClick={() => {
                  const confirmed = window.confirm(
                    "Reset all demo data? This will erase everything stored in this browser.",
                  );
                  if (confirmed) resetDemo();
                }}
                className="mt-3 flex h-10 items-center gap-2 rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-600 transition hover:bg-red-100"
              >
                <RotateCcw className="h-4 w-4" />
                Reset demo data
              </button>
            </section>
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
