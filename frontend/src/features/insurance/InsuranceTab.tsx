"use client";

import { useState } from "react";
import { api, formatCurrency, type InsurancePolicy } from "@/lib/api";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DeleteButton } from "@/components/ui/DeleteButton";

export function InsuranceTab({
  propertyId,
  policies,
  onChange,
}: {
  propertyId: string;
  policies: InsurancePolicy[];
  onChange: () => Promise<void>;
}) {
  const [provider, setProvider] = useState("");
  const [policyNumber, setPolicyNumber] = useState("");
  const [premium, setPremium] = useState("");
  const [startDate, setStartDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      await api.createInsurance(propertyId, {
        provider,
        policy_number: policyNumber,
        premium: parseFloat(premium || "0"),
        start_date: startDate || null,
        expiry_date: expiryDate,
      });
      setProvider("");
      setPolicyNumber("");
      setPremium("");
      setStartDate("");
      setExpiryDate("");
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
          <h2 className="font-semibold">Insurance</h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">Track coverage and renewal dates.</p>
        </div>
        <button type="button" onClick={() => { setErr(null); setAdding(true); }} className="btn-primary">
          Add policy
        </button>
      </div>

      {policies.length === 0 ? (
        <div className="card px-4 py-8 text-center">
          <p className="text-sm font-medium">No insurance policies yet</p>
          <p className="mt-1 text-sm text-[var(--muted)]">Add a policy to keep its renewal date visible.</p>
        </div>
      ) : (
        <div className="table-card">
          <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="th">Provider</th>
                <th className="th hidden sm:table-cell">Start</th>
                <th className="th">Expiry</th>
                <th className="th text-right">Premium</th>
                <th className="th">Status</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody>
              {[...policies]
                .sort((a, b) => b.expiry_date.localeCompare(a.expiry_date))
                .map((p) => {
                  const days = p.days_until_expiry;
                  const expired = p.status === "expired";
                  return (
                    <tr key={p.id}>
                      <td className="td">
                        <span className="font-semibold">{p.provider}</span>
                        {p.policy_number && (
                          <span className="text-[var(--muted)]"> · {p.policy_number}</span>
                        )}
                      </td>
                      <td className="td hidden text-[var(--muted)] sm:table-cell">{p.start_date ?? "—"}</td>
                      <td className="td whitespace-nowrap">{p.expiry_date}</td>
                      <td className="td text-right tabular-nums">
                        {p.premium > 0 ? formatCurrency(p.premium) : "—"}
                      </td>
                      <td className="td whitespace-nowrap">
                        {expired ? (
                          <StatusBadge tone="danger">Expired</StatusBadge>
                        ) : days === 0 ? (
                          <StatusBadge tone="warning">Expires today</StatusBadge>
                        ) : p.status === "expiring" ? (
                          <StatusBadge tone="warning">Expires in {days}d</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">Active · in {days}d</StatusBadge>
                        )}
                      </td>
                      <td className="td text-right">
                        <DeleteButton confirmMessage="Delete this policy?" onDelete={async () => { await api.deleteInsurance(p.id); await onChange(); }} />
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
          title="Add insurance policy"
          description="Record coverage details and the renewal date."
          onClose={() => setAdding(false)}
          onSubmit={submit}
          error={err}
          saving={saving}
          submitLabel="Add policy"
          size="wide"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Provider">
              <input className="input w-full" value={provider} onChange={(e) => setProvider(e.target.value)} required />
            </Field>
            <Field label="Policy number">
              <input className="input w-full" value={policyNumber} onChange={(e) => setPolicyNumber(e.target.value)} />
            </Field>
            <Field label="Premium">
              <MoneyInput className="input w-full" value={premium} onChange={(e) => setPremium(e.target.value)} />
            </Field>
            <Field label="Start date">
              <input type="date" className="input w-full" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
            <Field label="Expiry date">
              <input type="date" className="input w-full" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} required />
            </Field>
          </div>
        </Modal>
      )}
    </div>
  );
}
