"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  api,
  categoriesQueryOptions,
  formatCurrency,
  formatPhone,
  formatPropertyAddress,
  yearsQueryOptions,
} from "@/lib/api";
import { TransactionsTab } from "@/features/transactions/TransactionsTab";
import { TenantsTab } from "@/features/tenants/TenantsTab";
import { InsuranceTab } from "@/features/insurance/InsuranceTab";
import { MessagesTab } from "@/features/messages/MessagesTab";
import { ProvidersTab } from "@/features/providers/ProvidersTab";
import { PropertyEditForm } from "@/features/properties/PropertyEditForm";
import { HoaEditForm } from "@/features/properties/HoaEditForm";
import { EditButton } from "@/components/ui/EditButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { YearSelect } from "@/components/ui/YearSelect";
import {
  BackLink,
  CategoryBreakdown,
  OutstandingBanner,
  PropertyIcon,
  Stat,
} from "@/features/properties/PropertySummary";

type Tab = "overview" | "transactions" | "tenants" | "insurance" | "hoa" | "providers" | "messages";

export default function PropertyDetail() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const id = params.id;
  const requestedFilter = searchParams.get("type");
  const filter =
    requestedFilter === "all" || requestedFilter === "personal" || requestedFilter === "rental"
      ? requestedFilter
      : undefined;
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<Tab>("overview");
  const [editing, setEditing] = useState(false);
  const [editingHoa, setEditingHoa] = useState(false);
  const [year, setYear] = useState<number | "all">(new Date().getFullYear());

  const propertyQuery = useQuery({ queryKey: ["property", id], queryFn: () => api.getProperty(id) });
  const tenantsQuery = useQuery({ queryKey: ["tenants", id], queryFn: () => api.listTenants(id) });
  const transactionsQuery = useQuery({
    queryKey: ["transactions", id],
    queryFn: () => api.listTransactions(id),
  });
  const policiesQuery = useQuery({ queryKey: ["insurance", id], queryFn: () => api.listInsurance(id) });
  const summaryQuery = useQuery({
    queryKey: ["summary", id, year],
    queryFn: () => api.propertySummary(id, year),
  });
  const breakdownQuery = useQuery({
    queryKey: ["breakdown", id, year],
    queryFn: () => api.propertyBreakdown(id, year),
  });
  const outstandingQuery = useQuery({
    queryKey: ["outstanding", id, year],
    queryFn: () => api.propertyOutstanding(id, year),
  });

  const property = propertyQuery.data ?? null;
  const categoriesQuery = useQuery({
    ...categoriesQueryOptions(property?.kind ?? "rental"),
    enabled: !!property,
  });
  const summary = summaryQuery.data ?? null;
  const tenants = tenantsQuery.data ?? [];
  const currentTenant = tenants.find((tenant) => tenant.is_current);
  const transactions = useMemo(() => transactionsQuery.data ?? [], [transactionsQuery.data]);
  const policies = policiesQuery.data ?? [];
  const breakdown = breakdownQuery.data ?? [];
  const outstanding = outstandingQuery.data ?? null;
  const categories = categoriesQuery.data ?? [];
  const error =
    propertyQuery.error ?? tenantsQuery.error ?? summaryQuery.error ?? transactionsQuery.error ?? null;

  // Mutations refetch only this property's queries plus the portfolio overview,
  // leaving other cached data (and cross-session reference data) untouched.
  const refresh = useCallback(async () => {
    await queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[1] === id || query.queryKey[0] === "overview",
    });
  }, [queryClient, id]);

  const { data: activeYears = [] } = useQuery(yearsQueryOptions);
  const yearOptions = useMemo(() => {
    const set = new Set<number>([new Date().getFullYear(), ...activeYears]);
    return Array.from(set).sort((a, b) => b - a);
  }, [activeYears]);

  const filteredTransactions = useMemo(
    () =>
      year === "all"
        ? transactions
        : transactions.filter((t) => t.date.startsWith(`${year}`)),
    [transactions, year],
  );

  if (error) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <BackLink filter={filter} />
        <p className="mt-4 rounded-lg border border-red-300 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {(error as Error).message}
        </p>
      </main>
    );
  }

  if (!property || !summary) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <BackLink filter={filter} />
        <div className="mt-4 grid grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card h-20 animate-pulse" />
          ))}
        </div>
      </main>
    );
  }

  const tabs: Tab[] =
    property.kind === "personal"
      ? ["overview", "transactions", "insurance", "hoa", "providers"]
      : ["overview", "transactions", "tenants", "insurance", "hoa", "providers", "messages"];
  const address = formatPropertyAddress(property);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <BackLink kind={property.kind} filter={filter} />
      <div className="mt-4 space-y-4">
        <div className="relative isolate overflow-hidden rounded-2xl bg-[var(--brand-deep)] p-5 text-white shadow-lg shadow-slate-950/10 sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-32 -z-10 h-72 w-72 rounded-full border border-white/10" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-20 -z-10 h-52 w-52 rounded-full border border-white/10" />
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex min-w-0 items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/10 p-3 text-white">
                <PropertyIcon kind={property.kind} />
              </span>
              <div className="min-w-0">
                <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
                  Property
                </p>
                <h1 className="truncate text-3xl text-white">{property.name}</h1>
                {address && <p className="mt-1.5 text-sm text-white/70">{address}</p>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <StatusBadge
                tone={property.kind === "rental" && currentTenant ? "info" : "neutral"}
              >
                {property.kind === "personal"
                  ? "Owner-occupied"
                  : tenantsQuery.isLoading
                    ? "Checking occupancy…"
                    : currentTenant
                      ? "Rented out"
                      : "Vacant"}
              </StatusBadge>
              {!editing && (
                <EditButton
                  variant="inverse"
                  label="Edit property"
                  onEdit={() => setEditing(true)}
                />
              )}
            </div>
          </div>
        </div>

      {editing ? (
        <PropertyEditForm
          property={property}
          onClose={() => setEditing(false)}
          onSaved={async () => {
            await refresh();
            setEditing(false);
          }}
        />
      ) : (
      <>
      <div
        role="tablist"
        aria-label="Property sections"
        className="segmented-control w-fit"
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const currentIndex = tabs.indexOf(tab);
          const nextIndex =
            (currentIndex + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
          const nextTab = tabs[nextIndex];
          setTab(nextTab);
          event.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${nextTab}"]`)?.focus();
        }}
      >
        {tabs.map((t) => (
          <button
            key={t}
            id={`${t}-tab`}
            data-tab={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            aria-controls={`${t}-panel`}
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
            className={`tab whitespace-nowrap ${tab === t ? "tab-active" : ""}`}
          >
            {t === "hoa" ? "HOA" : t === "overview" ? "Overview" : t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div id="overview-panel" role="tabpanel" aria-labelledby="overview-tab" className="mt-4 space-y-4">
          <section className="dashboard-section">
            <div className="dashboard-section-header">
              <div>
                <h2 className="text-sm font-semibold text-[var(--foreground)]">Financial summary</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {year === "all" ? "Across all recorded years" : `Recorded activity for ${year}`}
                </p>
              </div>
              <label className="inline-flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-3 pr-1.5 text-xs font-semibold text-[var(--muted)] shadow-sm">
                Year
                <YearSelect
                  value={year}
                  options={yearOptions}
                  onChange={setYear}
                  className="input !rounded-lg !border-transparent !bg-[var(--surface-2)] !py-1.5 !font-semibold"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3 sm:p-5">
              <Stat label="Income" value={formatCurrency(summary.total_income)} tone="green" />
              <Stat label="Expenses" value={formatCurrency(summary.total_expense)} tone="red" />
              <Stat
                label="Net cash flow"
                value={formatCurrency(summary.total_income - summary.total_expense)}
                tone={summary.total_income - summary.total_expense >= 0 ? "green" : "red"}
              />
            </div>
          </section>

          {property.kind === "rental" && outstanding && outstanding.outstanding > 0.005 && (
            <OutstandingBanner data={outstanding} />
          )}

          <section aria-labelledby="quick-actions-heading" className="dashboard-section">
            <div className="dashboard-section-header">
              <div>
                <h2 id="quick-actions-heading" className="text-sm font-semibold text-[var(--foreground)]">
                  Quick actions
                </h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Go straight to the task you need.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-px bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-4">
              <button type="button" onClick={() => setTab("transactions")} className="group bg-[var(--surface)] p-5 text-left transition hover:bg-[var(--surface-2)]">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Money</span>
                <span className="mt-2 flex items-center justify-between text-sm font-semibold">
                  Add or review transactions
                  <span className="text-[var(--brand-contrast)] transition-transform group-hover:translate-x-1">→</span>
                </span>
              </button>
              {property.kind === "rental" && (
                <button type="button" onClick={() => setTab("tenants")} className="group bg-[var(--surface)] p-5 text-left transition hover:bg-[var(--surface-2)]">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">People</span>
                  <span className="mt-2 flex items-center justify-between text-sm font-semibold">
                    Manage tenants
                    <span className="text-[var(--brand-contrast)] transition-transform group-hover:translate-x-1">→</span>
                  </span>
                </button>
              )}
              <button type="button" onClick={() => setTab("insurance")} className="group bg-[var(--surface)] p-5 text-left transition hover:bg-[var(--surface-2)]">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Coverage</span>
                <span className="mt-2 flex items-center justify-between text-sm font-semibold">
                  Review insurance
                  <span className="text-[var(--brand-contrast)] transition-transform group-hover:translate-x-1">→</span>
                </span>
              </button>
              <button type="button" onClick={() => setTab("providers")} className="group bg-[var(--surface)] p-5 text-left transition hover:bg-[var(--surface-2)]">
                <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Services</span>
                <span className="mt-2 flex items-center justify-between text-sm font-semibold">
                  Find or manage providers
                  <span className="text-[var(--brand-contrast)] transition-transform group-hover:translate-x-1">→</span>
                </span>
              </button>
            </div>
          </section>

        </div>
      )}

      {tab === "hoa" && (
        <section id="hoa-panel" role="tabpanel" aria-labelledby="hoa-tab" className="dashboard-section mt-4">
          <div className="dashboard-section-header">
            <div>
              <h2 className="text-sm font-semibold text-[var(--foreground)]">Homeowners association</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">Association contact details for this property.</p>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setEditingHoa((value) => !value)}
            >
              {editingHoa ? "Cancel editing" : "Edit HOA details"}
            </button>
          </div>
          {editingHoa ? (
            <HoaEditForm
              property={property}
              onClose={() => setEditingHoa(false)}
              onSaved={async () => {
                await refresh();
                setEditingHoa(false);
              }}
            />
          ) : property.hoa_name || property.hoa_phone || property.hoa_email || property.hoa_webpage ? (
            <dl className="grid gap-4 p-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Association</dt>
                <dd className="mt-1 text-sm font-medium">{property.hoa_name || "Not recorded"}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Phone</dt>
                <dd className="mt-1 text-sm">
                  {property.hoa_phone ? (
                    <a href={`tel:${property.hoa_phone}`} className="link-action">{formatPhone(property.hoa_phone)}</a>
                  ) : "Not recorded"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Email</dt>
                <dd className="mt-1 text-sm">
                  {property.hoa_email ? (
                    <a href={`mailto:${property.hoa_email}`} className="link-action">{property.hoa_email}</a>
                  ) : "Not recorded"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Website</dt>
                <dd className="mt-1 break-all text-sm">
                  {property.hoa_webpage ? (
                    <a href={property.hoa_webpage} target="_blank" rel="noopener noreferrer" className="link-action">
                      {property.hoa_webpage}
                    </a>
                  ) : "Not recorded"}
                </dd>
              </div>
            </dl>
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm text-[var(--muted)]">No HOA contact details have been added yet.</p>
            </div>
          )}
        </section>
      )}

      {tab === "transactions" && (
        <section id="transactions-panel" role="tabpanel" aria-labelledby="transactions-tab" className="dashboard-section mt-4">
          <div className="dashboard-section-header">
            <h2 className="text-sm font-semibold text-[var(--foreground)]">Transactions</h2>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            <CategoryBreakdown items={breakdown} showIncome />
            <TransactionsTab
              propertyId={id}
              categories={categories}
              tenants={tenants}
              transactions={filteredTransactions}
              onChange={refresh}
            />
          </div>
        </section>
      )}
      {tab === "tenants" && (
        <div id="tenants-panel" role="tabpanel" aria-labelledby="tenants-tab" className="mt-4">
          <TenantsTab propertyId={id} tenants={tenants} outstanding={outstanding} onChange={refresh} />
        </div>
      )}
      {tab === "insurance" && (
        <div id="insurance-panel" role="tabpanel" aria-labelledby="insurance-tab" className="mt-4">
          <InsuranceTab propertyId={id} policies={policies} onChange={refresh} />
        </div>
      )}
      {tab === "messages" && (
        <div id="messages-panel" role="tabpanel" aria-labelledby="messages-tab" className="mt-4">
          <MessagesTab propertyId={id} tenants={tenants} />
        </div>
      )}
      {tab === "providers" && (
        <div id="providers-panel" role="tabpanel" aria-labelledby="providers-tab" className="mt-4">
          <ProvidersTab propertyId={id} tenants={tenants} propertyKind={property.kind} />
        </div>
      )}
      </>
      )}
      </div>
    </main>
  );
}
