"use client";

import { useState } from "react";
import { api, formatCurrency, formatPhone, formatPhoneInput, latestLease, tenantName, type OutstandingBalance, type Tenant } from "@/lib/api";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Switch } from "@/components/ui/Switch";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { EditButton } from "@/components/ui/EditButton";
import { TenantEditForm } from "./TenantEditForm";

export function TenantsTab({
  propertyId,
  tenants,
  outstanding,
  onChange,
}: {
  propertyId: string;
  tenants: Tenant[];
  outstanding: OutstandingBalance | null;
  onChange: () => Promise<void>;
}) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isCurrent, setIsCurrent] = useState(true);
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      let driverLicenseId: string | null = null;
      if (licenseFile) {
        driverLicenseId = (await api.uploadAttachment(licenseFile)).id;
      }
      await api.createTenant(propertyId, {
        first_name: firstName,
        last_name: lastName,
        email,
        phone,
        is_current: isCurrent,
        driver_license_id: driverLicenseId,
      });
      setFirstName("");
      setLastName("");
      setEmail("");
      setPhone("");
      setIsCurrent(true);
      setLicenseFile(null);
      const input = document.getElementById("new-tenant-license") as HTMLInputElement | null;
      if (input) input.value = "";
      await onChange();
      setAdding(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold">Tenants</h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">Manage occupants and lease history.</p>
        </div>
        <button type="button" onClick={() => { setErr(null); setAdding(true); }} className="btn-primary">
          Add tenant
        </button>
      </div>

      {tenants.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-6 py-10 text-center">
          <p className="text-sm font-medium">No tenants yet</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Add a tenant to keep contact details and lease history together.
          </p>
        </div>
      ) : (
        <div className="table-card">
          <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="th">Name</th>
                <th className="th hidden lg:table-cell">Email</th>
                <th className="th hidden md:table-cell">Phone</th>
                <th className="th text-right">Monthly rent</th>
                <th className="th hidden sm:table-cell">Lease</th>
                <th className="th"></th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => {
                const lease = latestLease(t.leases);
                return (
                  <tr key={t.id}>
                    <td className="td">
                      <span className="flex items-center gap-2 whitespace-nowrap font-semibold">
                        {tenantName(t)}
                        {t.is_current && <StatusBadge tone="info">Current</StatusBadge>}
                        {t.is_current && outstanding && outstanding.outstanding > 0.005 && (
                          <StatusBadge tone="warning">
                            Owes {formatCurrency(outstanding.outstanding)}
                          </StatusBadge>
                        )}
                      </span>
                    </td>
                    <td className="td hidden max-w-[16rem] truncate text-[var(--muted)] lg:table-cell">
                      {t.email || "—"}
                    </td>
                    <td className="td hidden whitespace-nowrap text-[var(--muted)] md:table-cell">
                      {t.phone ? formatPhone(t.phone) : "—"}
                    </td>
                    <td className="td text-right whitespace-nowrap tabular-nums">
                      {lease && lease.monthly_rent > 0 ? formatCurrency(lease.monthly_rent) : "—"}
                    </td>
                    <td className="td hidden whitespace-nowrap text-[var(--muted)] sm:table-cell">
                      {lease?.start_date ? `${lease.start_date} → ${lease.end_date ?? "?"}` : "—"}
                    </td>
                    <td className="td">
                      <div className="flex items-center justify-end gap-2">
                        <EditButton label="Edit tenant" onEdit={() => setEditing(t)} />
                        <DeleteButton
                          label="Delete tenant"
                          confirmMessage="Delete this tenant?"
                          onDelete={async () => {
                            await api.deleteTenant(t.id);
                            await onChange();
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {adding && (
        <Modal
          title="Add tenant"
          description="Add the occupant’s contact details. Lease terms can be added afterward."
          onClose={() => setAdding(false)}
          onSubmit={submit}
          error={err}
          saving={saving}
          submitLabel="Add tenant"
          size="wide"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="First name">
              <input className="input w-full" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            </Field>
            <Field label="Last name">
              <input className="input w-full" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </Field>
            <Field label="Email">
              <input className="input w-full" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Phone">
              <input className="input w-full" value={phone} onChange={(e) => setPhone(formatPhoneInput(e.target.value))} />
            </Field>
            <div>
              <span className="label">Occupancy</span>
              <label className="flex h-[38px] items-center gap-2 text-sm">
                <Switch checked={isCurrent} onChange={setIsCurrent} />
                Current tenant
              </label>
            </div>
            <Field label="Driver's license">
              <input
                id="new-tenant-license"
                type="file"
                accept="image/*,application/pdf"
                className="input w-full"
                onChange={(e) => setLicenseFile(e.target.files?.[0] ?? null)}
              />
            </Field>
          </div>
        </Modal>
      )}

      {editing && (
        <TenantEditForm
          tenant={editing}
          onClose={() => setEditing(null)}
          onChange={onChange}
        />
      )}
    </div>
  );
}
