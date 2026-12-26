"use client";

import { useEffect, useMemo, useState } from "react";
import { api, formatCurrency, type CategoryInfo, type Transaction } from "@/lib/api";
import { Field } from "@/components/ui/Field";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Modal } from "@/components/ui/Modal";
import { configFor, leavesFor, sectionFor, topLevel } from "./categories";

export function TransactionEditForm({
  transaction,
  propertyId,
  categories,
  defaultTenant,
  fullRent,
  initialSectionId,
  onClose,
  onSaved,
}: {
  transaction: Transaction | null;
  propertyId: string;
  categories: CategoryInfo[];
  defaultTenant: string;
  fullRent?: number | null;
  initialSectionId?: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const sections = useMemo(() => topLevel(categories), [categories]);
  const initialSection = transaction
    ? sectionFor(categories, transaction.category_id)?.id ?? sections[0]?.id ?? ""
    : initialSectionId && sections.some((item) => item.id === initialSectionId)
      ? initialSectionId
      : sections[0]?.id ?? "";
  const [sectionId, setSectionId] = useState(initialSection);
  const section = categories.find((c) => c.id === sectionId);
  const leaves = useMemo(() => (section ? leavesFor(categories, section) : []), [categories, section]);
  const initialLeaf = transaction?.category_id && leaves.some((leaf) => leaf.id === transaction.category_id)
    ? transaction.category_id
    : leaves[0]?.id ?? "";
  const [leafId, setLeafId] = useState(initialLeaf);

  useEffect(() => {
    if (!leaves.some((leaf) => leaf.id === leafId)) setLeafId(leaves[0]?.id ?? "");
  }, [leaves, leafId]);

  const cfg = configFor(categories, leafId);
  const leaf = categories.find((c) => c.id === leafId);
  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : "");
  const [date, setDate] = useState(transaction?.date ?? today);
  const [description, setDescription] = useState(transaction?.description ?? "");
  const [tenant, setTenant] = useState(transaction?.tenant_name ?? defaultTenant);
  const [file, setFile] = useState<File | null>(null);
  const [receiptPreviewFailed, setReceiptPreviewFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tenantPaid, setTenantPaid] = useState(transaction?.borne_by === "tenant");
  const [isFullRent, setIsFullRent] = useState(false);

  const showFullRent = fullRent != null && fullRent > 0 && !!leaf?.counts_as_rent;
  const showTenantPaid = cfg.deductible;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      let receiptId = transaction?.receipt_id ?? null;
      if (cfg.fields.includes("receipt") && file) {
        receiptId = (await api.uploadAttachment(file)).id;
      }
      const input = {
        category_id: leafId,
        amount: parseFloat(amount || "0"),
        date,
        description: cfg.fields.includes("description") ? description : "",
        tenant_name: cfg.fields.includes("tenant") ? tenant : "",
        borne_by: showTenantPaid && tenantPaid ? "tenant" as const : "landlord" as const,
        receipt_id: receiptId,
      };
      if (transaction) await api.updateTransaction(transaction.id, input);
      else await api.createTransaction(propertyId, input);
      await onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  function changeSection(nextSectionId: string) {
    setSectionId(nextSectionId);
    const nextSection = categories.find((c) => c.id === nextSectionId);
    setLeafId(nextSection ? leavesFor(categories, nextSection)[0]?.id ?? "" : "");
  }

  return (
    <Modal
      title={transaction ? "Edit transaction" : "Add transaction"}
      description={transaction ? "Update the transaction details below." : "Choose a section, then record the transaction details."}
      onClose={onClose}
      onSubmit={submit}
      error={err}
      saving={saving}
      submitLabel={transaction ? "Save changes" : "Add transaction"}
      size="wide"
    >
      <section>
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand-contrast)]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M3 9h18M8 15h3" />
            </svg>
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--foreground)]">Transaction section</h3>
            <p className="mt-0.5 text-xs text-[var(--muted)]">Changing this updates the category and available fields.</p>
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <Field label="Section">
            <select className="input h-10 w-full" value={sectionId} onChange={(e) => changeSection(e.target.value)}>
              {sections.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <section className="mt-6">
        <div className="mb-4 border-t border-[var(--border)] pt-5">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">Transaction details</h3>
          <p className="mt-0.5 text-xs text-[var(--muted)]">Enter the amount and supporting information.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {leaves.length > 0 && (
          <Field label="Category">
            <select className="input h-10 w-full" value={leafId} onChange={(e) => setLeafId(e.target.value)}>
              {leaves.map((item) => (
                <option key={item.id} value={item.id}>{item.label}</option>
              ))}
            </select>
          </Field>
        )}
        {cfg.fields.includes("date") && (
          <Field label="Date">
            <input type="date" className="input h-10 w-full" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
        )}
        {cfg.fields.includes("amount") && (
          <Field label="Amount">
            <MoneyInput
              className="input h-10 w-full"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                if (isFullRent) setIsFullRent(false);
              }}
              required
            />
          </Field>
        )}
        {showFullRent && (
          <Field label="Full rent">
            <label className="flex h-[38px] items-center gap-2 text-sm text-[var(--muted)]">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={isFullRent}
                onChange={(e) => {
                  setIsFullRent(e.target.checked);
                  setAmount(e.target.checked && fullRent != null ? String(fullRent) : "");
                }}
              />
              {formatCurrency(fullRent!)}
            </label>
          </Field>
        )}
        {cfg.fields.includes("tenant") && (
          <Field label="Tenant">
            <input className="input h-10 w-full" value={tenant} onChange={(e) => setTenant(e.target.value)} />
          </Field>
        )}
        {cfg.fields.includes("description") && (
          <Field label="Description">
            <input className="input h-10 w-full" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
        )}
        {cfg.fields.includes("receipt") && (
          <Field label={transaction?.receipt_id ? "Replace receipt" : "Receipt"}>
            <input
              type="file"
              accept="image/*,application/pdf"
              className="text-sm text-[var(--muted)] file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-indigo-700 hover:file:bg-indigo-100"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </Field>
        )}
      </div>
      {transaction?.receipt_id && (
        <div className="mt-3">
          {receiptPreviewFailed ? (
            <a href={api.attachmentUrl(transaction.receipt_id)} target="_blank" rel="noreferrer" className="text-sm font-medium text-indigo-700 underline">
              View current receipt
            </a>
          ) : (
            <a href={api.attachmentUrl(transaction.receipt_id)} target="_blank" rel="noreferrer" className="inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={api.attachmentUrl(transaction.receipt_id)}
                alt="Current receipt"
                onError={() => setReceiptPreviewFailed(true)}
                className="max-h-48 max-w-full rounded-lg border border-[var(--border)] object-contain"
              />
            </a>
          )}
        </div>
      )}
      {showTenantPaid && (
        <label className="mt-3 flex items-center gap-2 text-sm text-[var(--muted)]">
          <input type="checkbox" className="h-4 w-4" checked={tenantPaid} onChange={(e) => setTenantPaid(e.target.checked)} />
          Paid by tenant — deduct from rent owed
        </label>
      )}
      </section>
    </Modal>
  );
}
