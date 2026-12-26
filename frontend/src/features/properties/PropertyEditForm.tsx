"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, statesQueryOptions, type Property, type PropertyKind } from "@/lib/api";
import { Field } from "@/components/ui/Field";
import { Switch } from "@/components/ui/Switch";

export function PropertyEditForm({
  property,
  onClose,
  onSaved,
}: {
  property: Property;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(property.name);
  const [kind, setKind] = useState<PropertyKind>(property.kind);
  const [address, setAddress] = useState(property.address);
  const [city, setCity] = useState(property.city);
  const [stateField, setStateField] = useState(property.state);
  const [zip, setZip] = useState(property.zip);
  const [purchaseDate, setPurchaseDate] = useState(property.purchase_date ?? "");
  const [notes, setNotes] = useState(property.notes);
  const [remindersEnabled, setRemindersEnabled] = useState(property.reminders_enabled);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const { data: states = [] } = useQuery(statesQueryOptions);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      await api.updateProperty(property.id, {
        name,
        kind,
        address,
        city,
        state: stateField,
        zip,
        purchase_date: purchaseDate || null,
        notes,
        hoa_name: property.hoa_name,
        hoa_phone: property.hoa_phone,
        hoa_email: property.hoa_email,
        hoa_webpage: property.hoa_webpage,
        reminders_enabled: remindersEnabled,
      });
      await onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="dashboard-section mt-4">
      <div className="dashboard-section-header">
        <div>
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Update property</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Update the property address, use, and other details.
          </p>
        </div>
      </div>
      <div className="space-y-6 p-4 sm:p-5">
        {err && (
          <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            {err}
          </p>
        )}
        <section aria-labelledby="property-fields-heading">
          <h3 id="property-fields-heading" className="mb-3 text-sm font-semibold">Property details</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Name">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field label="Current use">
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value as PropertyKind)}>
                <option value="rental">Rental property</option>
                <option value="personal">Owner-occupied</option>
              </select>
            </Field>
            <Field label="Address">
              <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
            </Field>
            <Field label="City">
              <input className="input" value={city} onChange={(e) => setCity(e.target.value)} />
            </Field>
            <Field label="State">
              <select className="input" value={stateField} onChange={(e) => setStateField(e.target.value)}>
                <option value="">—</option>
                {states.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Zip">
              <input className="input" value={zip} onChange={(e) => setZip(e.target.value)} />
            </Field>
            <Field label="Purchase date">
              <input type="date" className="input" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
            </Field>
            <Field label="Notes">
              <textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
          {kind === "rental" && (
            <div className="mt-3 max-w-md">
              <Field label="Automated reminders">
                <label className="flex min-h-[38px] cursor-pointer items-center gap-3">
                  <Switch checked={remindersEnabled} onChange={setRemindersEnabled} />
                  <span className="text-sm text-[var(--muted)]">
                    {remindersEnabled
                      ? "Current tenant receives rent & lease reminders"
                      : "Paused — no automated texts"}
                  </span>
                </label>
              </Field>
            </div>
          )}
        </section>

      </div>
      <div className="flex justify-end gap-3 border-t border-[var(--border)] px-4 py-4 sm:px-5">
        <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Updating…" : "Update property"}
        </button>
      </div>
    </form>
  );
}
