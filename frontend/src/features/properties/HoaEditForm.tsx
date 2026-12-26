"use client";

import { useState } from "react";
import { api, formatPhoneInput, type Property } from "@/lib/api";
import { Field } from "@/components/ui/Field";

export function HoaEditForm({
  property,
  onClose,
  onSaved,
}: {
  property: Property;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(property.hoa_name);
  const [phone, setPhone] = useState(formatPhoneInput(property.hoa_phone));
  const [email, setEmail] = useState(property.hoa_email);
  const [webpage, setWebpage] = useState(property.hoa_webpage);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.updateProperty(property.id, {
        name: property.name,
        address: property.address,
        city: property.city,
        state: property.state,
        zip: property.zip,
        kind: property.kind,
        reminders_enabled: property.reminders_enabled,
        purchase_date: property.purchase_date,
        notes: property.notes,
        hoa_name: name,
        hoa_phone: phone,
        hoa_email: email,
        hoa_webpage: webpage,
      });
      await onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      {error && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="HOA name">
          <input className="input" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="HOA phone">
          <input className="input" value={phone} onChange={(event) => setPhone(formatPhoneInput(event.target.value))} />
        </Field>
        <Field label="HOA email">
          <input className="input" value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="HOA webpage">
          <input
            className="input"
            placeholder="https://…"
            value={webpage}
            onChange={(event) => setWebpage(event.target.value)}
          />
        </Field>
      </div>
      <div className="flex justify-end gap-3 border-t border-[var(--border)] pt-4">
        <button type="button" onClick={onClose} disabled={saving} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Updating…" : "Update HOA"}
        </button>
      </div>
    </form>
  );
}
