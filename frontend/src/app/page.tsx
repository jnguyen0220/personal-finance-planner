"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  api,
  formatCurrency,
  formatPropertyAddress,
  statesQueryOptions,
  yearsQueryOptions,
  type OverviewRow,
  type Property,
  type PropertyKind,
} from "@/lib/api";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { YearSelect } from "@/components/ui/YearSelect";
import { PropertyIcon } from "@/features/properties/PropertySummary";

type PropertyFilter = "all" | PropertyKind;

export default function Home() {
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setStateField] = useState("");
  const [zip, setZip] = useState("");
  const [kind, setKind] = useState<PropertyKind>("rental");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [year, setYear] = useState<number | "all">(new Date().getFullYear());
  const [kindFilter, setKindFilter] = useState<PropertyFilter>("all");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"properties" | "financials">("properties");

  // Keep old filtered links working while the portfolio defaults to all properties.
  useEffect(() => {
    const type = new URLSearchParams(window.location.search).get("type");
    if (type === "personal" || type === "rental") setKindFilter(type);
  }, []);

  // One aggregate request per year covers every property's summary and rent owed.
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["overview", year],
    queryFn: () => api.overview(year),
  });
  const rows: OverviewRow[] = useMemo(() => data?.rows ?? [], [data]);

  // Keep the address directory on an all-years key so financial year changes do not affect it.
  const {
    data: propertyOverview,
    isLoading: isPropertiesLoading,
    error: propertiesError,
    refetch: refetchProperties,
  } = useQuery({
    queryKey: ["overview", "all"],
    queryFn: () => api.overview("all"),
  });
  const properties: Property[] = useMemo(
    () => propertyOverview?.rows.map(({ property }) => property) ?? [],
    [propertyOverview],
  );

  const { data: states = [] } = useQuery(statesQueryOptions);

  const { data: activeYears = [] } = useQuery(yearsQueryOptions);
  const yearOptions = useMemo(() => {
    const set = new Set<number>([new Date().getFullYear(), ...activeYears]);
    return Array.from(set).sort((a, b) => b - a);
  }, [activeYears]);

  async function addProperty(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setFormError(null);
    try {
      await api.createProperty({ name, address, city, state, zip, kind });
      setName("");
      setAddress("");
      setCity("");
      setStateField("");
      setZip("");
      setKind("rental");
      await queryClient.invalidateQueries({ queryKey: ["overview"] });
      setAdding(false);
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const visibleProperties = useMemo(
    () =>
      properties.filter((property) => {
        const matchesKind = kindFilter === "all" || property.kind === kindFilter;
        const location = formatPropertyAddress(property).toLowerCase();
        const matchesSearch =
          !search.trim() ||
          `${property.name} ${location}`.toLowerCase().includes(search.trim().toLowerCase());
        return matchesKind && matchesSearch;
      }),
    [properties, kindFilter, search],
  );

  const visibleFinancialRows = useMemo(
    () =>
      rows.filter(
        ({ property }) => kindFilter === "all" || property.kind === kindFilter,
      ),
    [rows, kindFilter],
  );
  const visibleTotals = useMemo(
    () =>
      visibleFinancialRows.reduce(
        (sum, row) => ({
          income: sum.income + row.total_income,
          expense: sum.expense + row.total_expense,
          unpaid_rent: sum.unpaid_rent + row.unpaid_rent,
          outstanding: sum.outstanding + row.outstanding,
        }),
        { income: 0, expense: 0, unpaid_rent: 0, outstanding: 0 },
      ),
    [visibleFinancialRows],
  );
  const visibleNet =
    visibleTotals.income - visibleTotals.expense - visibleTotals.unpaid_rent;
  const filterOptions: { value: PropertyFilter; label: string }[] = [
    { value: "all", label: "All properties" },
    { value: "rental", label: "Rental properties" },
    { value: "personal", label: "Owner-occupied" },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--brand-contrast)]">
            Property portfolio
          </p>
          <h1 className="text-4xl leading-none">Your properties</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            One place to manage addresses, finances, tenants, and coverage.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setAdding(true);
          }}
          className="btn-primary"
        >
          <span aria-hidden="true" className="text-lg leading-none">+</span>
          Add property
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Portfolio views"
        className="segmented-control mb-6"
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const nextTab = activeTab === "properties" ? "financials" : "properties";
          setActiveTab(nextTab);
          event.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${nextTab}"]`)?.focus();
        }}
      >
        {(["properties", "financials"] as const).map((tab) => (
          <button
            key={tab}
            id={`${tab}-tab`}
            data-tab={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`${tab}-panel`}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => setActiveTab(tab)}
            className={`segmented-tab px-4 ${activeTab === tab ? "segmented-tab-active" : ""}`}
          >
            {tab === "financials" ? "Financials" : "Properties"}
          </button>
        ))}
      </div>

      <div
        id="financials-panel"
        role="tabpanel"
        aria-labelledby="financials-tab"
        hidden={activeTab !== "financials"}
      >
        {isLoading ? (
          <div className="card mt-2 h-48 animate-pulse" aria-label="Loading financials" />
        ) : error && !data ? (
          <div
            role="alert"
            className="card mt-2 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-semibold">Your portfolio couldn&apos;t be loaded</p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {(error as Error).message}. Your property records have not been changed.
              </p>
            </div>
            <button type="button" onClick={() => void refetch()} className="btn-secondary">
              Try again
            </button>
          </div>
        ) : rows.length > 0 ? (
          <section className="dashboard-section mt-2">
            <div className="dashboard-section-header">
              <SectionHeading title="Portfolio financials" />
              <div className="flex flex-wrap items-center gap-2">
                <label className="block min-w-[190px] sm:max-w-[260px]">
                  <span className="sr-only">Filter financials by property use</span>
                  <select
                    aria-label="Filter financials by property use"
                    value={kindFilter}
                    onChange={(event) => setKindFilter(event.target.value as PropertyFilter)}
                    className="input w-full"
                  >
                    {filterOptions.map(({ value, label }) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="inline-flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-3 pr-1.5 text-xs font-semibold text-[var(--muted)]">
                  Year
                  <YearSelect
                    value={year}
                    options={yearOptions}
                    onChange={setYear}
                    className="input !rounded-md !border-transparent !bg-[var(--surface-2)] !py-1.5 !font-semibold"
                  />
                </label>
              </div>
            </div>
            <div className="p-4 sm:p-5">
              <section
                aria-label={`Portfolio financials for ${year === "all" ? "all years" : year}`}
                className={`relative isolate grid grid-cols-1 overflow-hidden rounded-2xl border border-[#294766] bg-gradient-to-br from-[#10233d] via-[#163756] to-[#1b4267] text-white shadow-[0_18px_42px_rgba(15,35,60,0.14)] divide-y divide-white/10 sm:divide-x sm:divide-y-0 ${
                  visibleFinancialRows.some(({ property }) => property.kind === "rental")
                    ? "sm:grid-cols-5"
                    : "sm:grid-cols-3"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-16 -top-32 h-72 w-72 rounded-full bg-sky-300/10 blur-3xl"
                />
                <SummaryMetric
                  label="Recorded income"
                  value={formatCurrency(visibleTotals.income)}
                  tone={visibleTotals.income > 0.005 ? "positive" : "neutral"}
                  accent="income"
                />
                <SummaryMetric
                  label="Recorded expenses"
                  value={formatCurrency(visibleTotals.expense)}
                  tone={visibleTotals.expense > 0.005 ? "negative" : "neutral"}
                  accent="expense"
                />
                <SummaryMetric
                  label="Non-payment loss"
                  value={formatCurrency(visibleTotals.unpaid_rent)}
                  tone={visibleTotals.unpaid_rent > 0.005 ? "warning" : "neutral"}
                  accent="rent"
                />
                <SummaryMetric
                  label="Net cash flow"
                  value={formatCurrency(visibleNet)}
                  tone={visibleNet > 0.005 ? "positive" : visibleNet < -0.005 ? "negative" : "neutral"}
                  accent="cashflow"
                />
                {visibleFinancialRows.some(({ property }) => property.kind === "rental") && (
                  <SummaryMetric
                    label="Unpaid rent"
                    value={formatCurrency(visibleTotals.outstanding)}
                    tone={visibleTotals.outstanding > 0.005 ? "warning" : "neutral"}
                    accent="rent"
                  />
                )}
              </section>
              {visibleFinancialRows.length > 0 && (
                <div className="mt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Property rollup</h3>
                    <span className="text-xs text-[var(--muted)]">
                      {visibleFinancialRows.length} {visibleFinancialRows.length === 1 ? "property" : "properties"}
                    </span>
                  </div>
                  <div className="table-card">
                    <div className="table-scroll">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th scope="col" className="th">Property</th>
                            <th scope="col" className="th text-right">Income</th>
                            <th scope="col" className="th text-right">Expenses</th>
                            <th scope="col" className="th text-right">Non-payment loss</th>
                            <th scope="col" className="th text-right">Net</th>
                            <th scope="col" className="th text-right">Rent owed</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleFinancialRows.map((row) => (
                            <tr key={row.property.id}>
                              <td className="td">
                                <Link
                                  href={`/properties/${row.property.id}?type=${kindFilter}`}
                                  className="font-semibold text-[var(--brand-contrast)] hover:underline"
                                >
                                  {row.property.name}
                                </Link>
                                <span className="mt-0.5 block text-xs text-[var(--muted)]">
                                  {row.property.kind === "personal"
                                    ? "Owner-occupied"
                                    : row.tenant_name
                                      ? "Rented out"
                                      : "Vacant"}
                                </span>
                              </td>
                              <td className="td text-right tabular-nums">{formatCurrency(row.total_income)}</td>
                              <td className="td text-right tabular-nums">{formatCurrency(row.total_expense)}</td>
                              <td className="td text-right tabular-nums">{formatCurrency(row.unpaid_rent)}</td>
                              <td className={`td text-right font-semibold tabular-nums ${row.net >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                                {formatCurrency(row.net)}
                              </td>
                              <td className="td text-right tabular-nums">
                                {row.property.kind === "rental" ? formatCurrency(row.outstanding) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : (
          <div className="dashboard-section mt-2 flex flex-col items-center gap-3 px-6 py-12 text-center">
            <div>
              <p className="font-semibold">Financials will appear here</p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Add a property to start tracking portfolio income and expenses.
              </p>
            </div>
          </div>
        )}
      </div>

      <section
        aria-label="Property list"
        className="dashboard-section"
        hidden={activeTab !== "properties"}
        id="properties-panel"
        role="tabpanel"
        aria-labelledby="properties-tab"
      >
        {!isPropertiesLoading && propertyOverview && (
          <div className="dashboard-section-header">
            <SectionHeading
              title="Properties"
              detail={`${visibleProperties.length} ${visibleProperties.length === 1 ? "property" : "properties"}`}
            />
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <label className="relative block min-w-[190px] flex-1 sm:max-w-[260px]">
                <span className="sr-only">Search properties</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m16.5 16.5 4 4" />
                </svg>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search properties"
                  className="input w-full pl-9"
                />
              </label>
              <label className="block min-w-[190px] flex-1 sm:max-w-[260px]">
                <span className="sr-only">Filter properties by use</span>
                <select
                  aria-label="Filter properties by use"
                  value={kindFilter}
                  onChange={(event) => setKindFilter(event.target.value as PropertyFilter)}
                  className="input w-full"
                >
                  {filterOptions.map(({ value, label }) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
      )}

      {isPropertiesLoading ? (
        <div className="m-5 h-48 animate-pulse rounded-xl bg-[var(--surface-2)]" aria-label="Loading properties" />
      ) : propertiesError && !propertyOverview ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="font-semibold">Your properties couldn&apos;t be loaded</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {(propertiesError as Error).message}. Your property records have not been changed.
            </p>
          </div>
          <button type="button" onClick={() => void refetchProperties()} className="btn-secondary">
            Try again
          </button>
        </div>
      ) : properties.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="font-semibold">Your portfolio is ready to begin</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Add a property to save its address and details.
          </p>
        </div>
      ) : visibleProperties.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="text-sm font-medium">No matching properties</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            No properties match this filter. Try another view or add a property.
          </p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table min-w-[650px]">
            <thead>
              <tr>
                <th scope="col" className="th">Property</th>
                <th scope="col" className="th">Use</th>
                <th scope="col" className="th hidden sm:table-cell">Tenant</th>
                <th scope="col" className="th text-right">Monthly rent</th>
                <th scope="col" className="th text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {visibleProperties.map((property) => {
                const location = formatPropertyAddress(property);
                const operation = propertyOverview?.rows.find((row) => row.property.id === property.id);
                return (
                  <tr key={property.id}>
                    <td className="td">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-soft)] p-2 text-[var(--brand-deep)]">
                          <PropertyIcon kind={property.kind} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{property.name}</span>
                          <span className="mt-0.5 block truncate text-xs text-[var(--muted)]">
                            {location || "Address not recorded"}
                          </span>
                        </span>
                      </div>
                    </td>
                    <td className="td">
                      <StatusBadge
                        tone={property.kind === "rental" && operation?.tenant_name ? "info" : "neutral"}
                      >
                        {property.kind === "personal"
                          ? "Owner-occupied"
                          : operation?.tenant_name
                            ? "Rented out"
                            : "Vacant"}
                      </StatusBadge>
                    </td>
                    <td className="td hidden text-sm text-[var(--muted)] sm:table-cell">
                      {property.kind === "rental" ? operation?.tenant_name || "No tenant" : "—"}
                    </td>
                    <td className="td whitespace-nowrap text-right text-sm tabular-nums">
                      {property.kind === "rental" &&
                      operation?.tenant_name &&
                      operation.monthly_rent > 0
                        ? formatCurrency(operation.monthly_rent)
                        : "—"}
                    </td>
                    <td className="td text-right">
                      <Link
                        href={`/properties/${property.id}?type=${kindFilter}`}
                        className="btn-secondary whitespace-nowrap !px-3 !py-1.5"
                        aria-label={`View details for ${property.name}`}
                      >
                        View details
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
      )}
      </section>
      {adding && (
        <Modal
          title="Add property"
          description="Add a rental or owner-occupied property to your portfolio."
          onClose={() => setAdding(false)}
          onSubmit={addProperty}
          error={formError}
          saving={saving}
          submitLabel="Add property"
          size="wide"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Name">
              <input
                className="input w-full"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. 12 Oak Street"
                required
              />
            </Field>
            <Field label="Current use">
              <select className="input w-full" value={kind} onChange={(e) => setKind(e.target.value as PropertyKind)}>
                <option value="rental">Rental property</option>
                <option value="personal">Owner-occupied</option>
              </select>
            </Field>
            <Field label="Address">
              <input className="input w-full" value={address} onChange={(e) => setAddress(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="City">
                <input className="input w-full" value={city} onChange={(e) => setCity(e.target.value)} />
              </Field>
              <Field label="State">
                <select className="input w-full" value={state} onChange={(e) => setStateField(e.target.value)}>
                  <option value="">—</option>
                  {states.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Zip">
              <input
                className="input w-full"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                inputMode="numeric"
                pattern="\d{5}"
                maxLength={5}
                placeholder="12345"
              />
            </Field>
          </div>
        </Modal>
      )}
    </main>
  );
}

function SummaryMetric({
  label,
  value,
  tone,
  accent,
}: {
  label: string;
  value: string;
  tone: "positive" | "negative" | "warning" | "neutral";
  accent: "income" | "expense" | "cashflow" | "rent";
}) {
  const accentColor = {
    income: "bg-emerald-400",
    expense: "bg-rose-400",
    cashflow: "bg-sky-300",
    rent: "bg-amber-300",
  }[accent];

  return (
    <div className="relative z-10 px-5 py-5 sm:px-7 sm:py-6">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${accentColor}`} />
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-300">{label}</p>
      </div>
      <p
        className={`mt-2 text-[1.8rem] font-semibold tracking-tight tabular-nums ${
          tone === "positive"
            ? "text-emerald-300"
            : tone === "warning"
              ? "text-amber-300"
              : tone === "negative"
                ? "text-rose-300"
                : "text-white"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function SectionHeading({
  title,
  detail,
}: {
  title: string;
  detail?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--accent)]" />
      <h2 className="text-base font-semibold tracking-tight text-[var(--foreground)]">{title}</h2>
      {detail && (
        <span className="badge border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]">
          {detail}
        </span>
      )}
    </div>
  );
}
