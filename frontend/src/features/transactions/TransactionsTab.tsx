"use client";

import { useMemo, useState } from "react";
import type { CategoryInfo, Tenant, Transaction } from "@/lib/api";
import { tenantName } from "@/lib/api";
import { subtreeIds, topLevel } from "./categories";
import { AllTransactionsTable, CategoryTable } from "./TransactionTables";
import { TransactionEditForm } from "./TransactionEditForm";

export function TransactionsTab({
  propertyId,
  categories,
  tenants,
  transactions,
  onChange,
}: {
  propertyId: string;
  categories: CategoryInfo[];
  tenants: Tenant[];
  transactions: Transaction[];
  onChange: () => Promise<void>;
}) {
  const [catTab, setCatTab] = useState("all");
  const [transactionForm, setTransactionForm] = useState<Transaction | null | undefined>(undefined);

  const currentTenant = tenants.find((t) => t.is_current);
  const currentTenantName = currentTenant ? tenantName(currentTenant) : "";
  const fullRent = currentTenant?.active_lease?.monthly_rent ?? null;

  // A tab per applicable top-level category (grouping parents included).
  const tabNodes = useMemo(() => topLevel(categories), [categories]);

  const visibleTransactions = useMemo(() => {
    if (catTab === "all") return transactions;
    const node = categories.find((c) => c.id === catTab);
    if (!node) return [];
    const ids = subtreeIds(categories, node);
    return transactions.filter((t) => ids.has(t.category_id));
  }, [transactions, catTab, categories]);

  const tableToolbar = (
    <>
      <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--muted)]">
        Section
        <select
          aria-label="Filter transactions by category"
          value={catTab}
          onChange={(event) => setCatTab(event.target.value)}
          className="input max-w-[220px] !rounded-md !py-1.5"
        >
          <option value="all">All categories</option>
          {tabNodes.map((node) => (
            <option key={node.id} value={node.id}>
              {node.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        aria-expanded={transactionForm === null}
        onClick={() => setTransactionForm((form) => (form === null ? undefined : null))}
        className="btn-primary inline-flex items-center gap-2"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          {transactionForm === null ? (
            <path d="M5 12h14" />
          ) : (
            <>
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </>
          )}
        </svg>
        {transactionForm === null ? "Close" : "Add transaction"}
      </button>
    </>
  );

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-5">
        {tableToolbar}
      </div>

      {visibleTransactions.length === 0 ? (
        <div className="table-card">
          <p className="px-4 py-8 text-center text-sm text-[var(--muted)]">
            {catTab === "all" ? "No transactions yet." : "No transactions in this section."}
          </p>
        </div>
      ) : catTab === "all" ? (
        <AllTransactionsTable
          rows={visibleTransactions}
          categories={categories}
          onEdit={(transaction) => setTransactionForm(transaction)}
          onChange={onChange}
        />
      ) : (
        <CategoryTable category={catTab} categories={categories} rows={visibleTransactions} onEdit={(transaction) => setTransactionForm(transaction)} onChange={onChange} />
      )}

      {transactionForm !== undefined && (
        <TransactionEditForm
          transaction={transactionForm}
          propertyId={propertyId}
          categories={categories}
          defaultTenant={currentTenantName}
          fullRent={fullRent}
          initialSectionId={catTab === "all" ? undefined : catTab}
          onClose={() => setTransactionForm(undefined)}
          onSaved={async () => {
            setTransactionForm(undefined);
            await onChange();
          }}
        />
      )}
    </div>
  );
}
