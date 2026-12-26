export type PropertyKind = "rental" | "personal";
export type TxKind = "income" | "expense";
export type TxBorneBy = "landlord" | "tenant";
export type TxField = "date" | "amount" | "tenant" | "description" | "receipt";

export interface Property {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  kind: PropertyKind;
  reminders_enabled: boolean;
  purchase_date: string | null;
  notes: string;
  hoa_name: string;
  hoa_phone: string;
  hoa_email: string;
  hoa_webpage: string;
  created_at: string;
}

export interface PropertyInput {
  name: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  kind?: PropertyKind;
  reminders_enabled?: boolean;
  purchase_date?: string | null;
  notes?: string;
  hoa_name?: string;
  hoa_phone?: string;
  hoa_email?: string;
  hoa_webpage?: string;
}

export interface Lease {
  id: string;
  tenant_id: string;
  monthly_rent: number;
  start_date: string | null;
  end_date: string | null;
  rent_due_day: number | null;
  late_fee: number;
  notes: string;
  created_at: string;
}

export interface LeaseInput {
  monthly_rent?: number;
  start_date?: string | null;
  end_date?: string | null;
  rent_due_day?: number | null;
  late_fee?: number;
  notes?: string;
}

export interface Tenant {
  id: string;
  property_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  is_current: boolean;
  notes: string;
  driver_license_id: string | null;
  created_at: string;
  leases: Lease[];
  active_lease: Lease | null;
}

/// Full display name for a tenant, tolerant of a missing last name.
export function tenantName(t: Pick<Tenant, "first_name" | "last_name">): string {
  return `${t.first_name} ${t.last_name}`.trim();
}

/// The tenant's most recent lease by start date, falling back to creation
/// order when start dates are missing. Returns null when there are no leases.
export function latestLease(leases: Lease[]): Lease | null {
  if (leases.length === 0) return null;
  return leases.reduce((latest, lease) => {
    const a = lease.start_date ?? lease.created_at;
    const b = latest.start_date ?? latest.created_at;
    return a > b ? lease : latest;
  });
}

/// Format a day-of-month (1–31) with an ordinal suffix, e.g. "1st", "5th".
export function formatDayOfMonth(day: number | null): string | null {
  if (day == null) return null;
  const n = day;
  if (!Number.isFinite(n)) return String(day);
  const suffix =
    n % 100 >= 11 && n % 100 <= 13
      ? "th"
      : n % 10 === 1
        ? "st"
        : n % 10 === 2
          ? "nd"
          : n % 10 === 3
            ? "rd"
            : "th";
  return `${n}${suffix}`;
}

export interface TenantInput {
  first_name: string;
  last_name?: string;
  email?: string;
  phone?: string;
  is_current?: boolean;
  notes?: string;
  driver_license_id?: string | null;
}

export interface Transaction {
  id: string;
  property_id: string;
  kind: TxKind;
  category_id: string;
  category_label: string;
  amount: number;
  date: string;
  description: string;
  tenant_name: string;
  borne_by: TxBorneBy;
  receipt_id: string | null;
  created_at: string;
}

export interface TransactionInput {
  category_id: string;
  amount: number;
  date: string;
  description?: string;
  tenant_name?: string;
  borne_by?: TxBorneBy;
  receipt_id?: string | null;
}

export type InsuranceStatus = "expired" | "expiring" | "active";

export interface InsurancePolicy {
  id: string;
  property_id: string;
  provider: string;
  policy_number: string;
  premium: number;
  start_date: string | null;
  expiry_date: string;
  notes: string;
  created_at: string;
  days_until_expiry: number;
  status: InsuranceStatus;
}

export interface InsuranceInput {
  provider: string;
  policy_number?: string;
  premium?: number;
  start_date?: string | null;
  expiry_date: string;
  notes?: string;
}

export interface Attachment {
  id: string;
  stored_name: string;
  original_name: string;
  content_type: string;
  size: number;
  uploaded_at: string;
}

/// An inbound invoice attachment awaiting review.
export interface InboxItem {
  id: string;
  gmail_id: string;
  thread_id: string;
  from_addr: string;
  subject: string;
  snippet: string;
  received_at: string;
  attachment_id: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  status: string;
  created_at: string;
}

/// The details a reviewer supplies to file an inbox invoice as a transaction.
export interface InboxAssignInput {
  property_id: string;
  category_id: string;
  amount: number;
  date: string;
  description?: string;
  tenant_name?: string;
  borne_by?: TxBorneBy;
}

export interface PropertySummary {
  total_income: number;
  total_expense: number;
}

export interface CategoryTotal {
  kind: TxKind;
  category: string;
  total: number;
}

export interface OutstandingBalance {
  monthly_rent: number;
  expected: number;
  paid: number;
  unpaid_rent: number;
  carry_over: number;
  outstanding: number;
  year: string;
}

export interface OverviewRow {
  property: Property;
  total_income: number;
  total_expense: number;
  net: number;
  unpaid_rent: number;
  outstanding: number;
  monthly_rent: number;
  tenant_name: string | null;
}

export interface PortfolioTotals {
  kind: PropertyKind;
  income: number;
  expense: number;
  net: number;
  unpaid_rent: number;
  outstanding: number;
  gain_pct: number | null;
}

export interface OverviewResponse {
  rows: OverviewRow[];
  totals: PortfolioTotals[];
}

export interface TaxCategoryTotal {
  category: string;
  total: number;
}

export interface TaxPropertyReport {
  property: Property;
  income: TaxCategoryTotal[];
  expense: TaxCategoryTotal[];
  total_income: number;
  total_expense: number;
  net: number;
}

export interface TaxReport {
  year: string;
  properties: TaxPropertyReport[];
  income: TaxCategoryTotal[];
  expense: TaxCategoryTotal[];
  total_income: number;
  total_expense: number;
  net: number;
}

/// A category resolved by the backend for a given property kind. Categories
/// form a tree: a node with `parent_id` is a sub-category, and a non-selectable
/// node is a grouping parent that organizes its children.
export interface CategoryInfo {
  id: string;
  label: string;
  parent_id: string | null;
  kind: TxKind;
  fields: TxField[];
  deductible: boolean;
  counts_as_rent: boolean;
  selectable: boolean;
  applies: boolean;
  position: number;
}

/// A category with its raw, editable attributes, as managed on the Admin page.
export interface AdminCategory {
  id: string;
  label: string;
  parent_id: string | null;
  kind: TxKind;
  fields: string[];
  deductible: boolean;
  applies_rental: boolean;
  applies_personal: boolean;
  selectable: boolean;
  counts_as_rent: boolean;
  position?: number;
}

/// The known editable dropdown lists managed on the Admin page.
export type OptionListName = "provider_kinds";

/// A US state served by the backend for address selection.
export interface UsState {
  code: string;
  name: string;
}

/// An actionable alert resolved entirely by the backend.
export type NotificationSeverity = "info" | "warning" | "error";

export interface Notification {
  id: string;
  kind: string;
  severity: NotificationSeverity;
  title: string;
  body: string;
  link: string | null;
  property_id: string | null;
  created_at: string;
}

/// An application event log entry, shown on the admin Logs page.
export type LogLevel = "error" | "warning" | "info";

export interface LogEntry {
  id: string;
  level: LogLevel;
  source: string;
  message: string;
  created_at: string;
}

/// A text message sent (or attempted) to a tenant.
export type MessageStatus = "queued" | "sent" | "failed";

export interface Message {
  id: string;
  tenant_id: string;
  property_id: string;
  kind: string;
  to_phone: string;
  body: string;
  status: MessageStatus;
  error: string | null;
  created_at: string;
  sent_at: string | null;
}

export interface MessageInput {
  kind?: string;
  body: string;
}

/// Delivery summary returned after broadcasting to all current tenants.
export interface BroadcastResult {
  total: number;
  sent: number;
  failed: number;
}

/// A current tenant a broadcast would reach.
export interface BroadcastRecipient {
  id: string;
  name: string;
  phone: string;
  property_name: string;
}

export interface Settings {
  messaging_enabled: boolean;
  property_messaging_enabled: boolean;
  signature: string;
  lease_notify_days: number;
  insurance_notify_days: number;
  contact_phones: string[];
  daily_email_enabled: boolean;
  daily_reminders_enabled: boolean;
  next_daily_run: string;
}

export interface TemplatePlaceholder {
  token: string;
  description: string;
}

export interface MessageTemplate {
  kind: string;
  label: string;
  description: string;
  group: string;
  placeholders: TemplatePlaceholder[];
  body: string;
  default_body: string;
  is_custom: boolean;
}

/// A utility provider a tenant contacts to set up service.
export interface Provider {
  id: string;
  property_id: string;
  kind: string;
  name: string;
  phone: string;
  homepage: string;
  updated_at: string;
  created_at: string;
}

export interface ProviderInput {
  kind: string;
  name: string;
  phone?: string;
  homepage?: string;
  updated_at?: string;
}

export interface ProviderFetchResult {
  name: string | null;
  phone: string | null;
  kind: string | null;
  homepage: string;
  updated_at: string;
}

/// Turns a non-OK response into an Error carrying the backend's message.
async function toError(res: Response, fallback = "request failed"): Promise<Error> {
  const body = await res.json().catch(() => ({ error: res.statusText }));
  return new Error(body.error ?? fallback);
}

/// The single outbound-HTTP choke point for the browser app. Every request to
/// the backend funnels through here, so the `/api` base path, `no-store`
/// caching, request logging and network-error normalization live in exactly
/// one place. Nothing else in the app calls `fetch` directly.
async function httpFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = `/api${path}`;
  const method = init?.method ?? "GET";
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    if (process.env.NODE_ENV !== "production") {
      console.debug(`[api] ${method} ${url} -> ${res.status}`);
    }
    return res;
  } catch (err) {
    console.error(`[api] ${method} ${url} failed`, err);
    throw err instanceof Error ? err : new Error("network request failed");
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await httpFetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  return res.json();
}

type CachedEnvelope<T> = { etag: string | null; data: T };

function cacheKey(path: string): string {
  return `pfp:cache:${path}`;
}

function readCache<T>(path: string): CachedEnvelope<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(cacheKey(path));
    return raw ? (JSON.parse(raw) as CachedEnvelope<T>) : null;
  } catch {
    return null;
  }
}

function writeCache<T>(path: string, env: CachedEnvelope<T>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(cacheKey(path), JSON.stringify(env));
  } catch {
    // Best-effort: ignore quota or serialization failures.
  }
}

// GET slow-changing data with ETag revalidation. Sends the stored hash via
// If-None-Match; on 304 the cached body is reused, and new data is only
// downloaded (and persisted) when the server's hash has changed.
async function cachedRequest<T>(path: string): Promise<T> {
  const cached = readCache<T>(path);
  const res = await httpFetch(path, {
    headers: cached?.etag ? { "If-None-Match": cached.etag } : undefined,
  });
  if (res.status === 304 && cached) return cached.data;
  if (!res.ok) throw await toError(res);
  const data = (await res.json()) as T;
  writeCache<T>(path, { etag: res.headers.get("ETag"), data });
  return data;
}

/// Optional `?year=` query for the endpoints that accept a year filter; empty
/// (all years) when no specific year is selected.
function yearQuery(year?: number | "all"): string {
  return year && year !== "all" ? `?year=${year}` : "";
}

export const api = {
  overview: (year?: number | "all") =>
    request<OverviewResponse>(`/overview${yearQuery(year)}`),
  years: () => request<number[]>("/years"),
  taxReport: (year?: number | "all") =>
    request<TaxReport>(`/tax-report${yearQuery(year)}`),
  getProperty: (id: string) => request<Property>(`/properties/${id}`),
  createProperty: (input: PropertyInput) =>
    request<Property>("/properties", { method: "POST", body: JSON.stringify(input) }),
  updateProperty: (id: string, input: PropertyInput) =>
    request<Property>(`/properties/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  propertySummary: (id: string, year?: number | "all") =>
    request<PropertySummary>(`/properties/${id}/summary${yearQuery(year)}`),
  propertyBreakdown: (id: string, year?: number | "all") =>
    request<CategoryTotal[]>(`/properties/${id}/breakdown${yearQuery(year)}`),
  propertyOutstanding: (id: string, year?: number | "all") =>
    request<OutstandingBalance>(`/properties/${id}/outstanding${yearQuery(year)}`),

  categories: (kind: PropertyKind) =>
    cachedRequest<CategoryInfo[]>(`/categories?kind=${kind}`),

  listAdminCategories: () => request<AdminCategory[]>("/admin/categories"),
  createCategory: (input: AdminCategory) =>
    request<AdminCategory>("/admin/categories", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateCategory: (id: string, input: AdminCategory) =>
    request<AdminCategory>(`/admin/categories/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  deleteCategory: (id: string) =>
    request<void>(`/admin/categories/${encodeURIComponent(id)}`, { method: "DELETE" }),

  optionList: (list: OptionListName) => cachedRequest<string[]>(`/option-lists/${list}`),
  updateOptionList: (list: OptionListName, values: string[]) =>
    request<string[]>(`/option-lists/${list}`, {
      method: "PUT",
      body: JSON.stringify(values),
    }),

  states: () => cachedRequest<UsState[]>("/states"),

  notifications: () => request<Notification[]>("/notifications"),
  dismissNotification: (id: string) =>
    request<void>(`/notifications/${id}/dismiss`, { method: "POST" }),

  logs: () => request<LogEntry[]>("/admin/logs"),
  clearLogs: () => request<void>("/admin/logs", { method: "DELETE" }),

  getSettings: () => request<Settings>("/settings"),
  updateSettings: (input: Partial<Settings>) =>
    request<Settings>("/settings", { method: "PUT", body: JSON.stringify(input) }),

  listTemplates: () => request<MessageTemplate[]>("/message-templates"),
  updateTemplate: (kind: string, body: string) =>
    request<MessageTemplate>(`/message-templates/${kind}`, {
      method: "PUT",
      body: JSON.stringify({ body }),
    }),

  listTenants: (propertyId: string) =>
    request<Tenant[]>(`/properties/${propertyId}/tenants`),
  createTenant: (propertyId: string, input: TenantInput) =>
    request<Tenant>(`/properties/${propertyId}/tenants`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateTenant: (id: string, input: TenantInput) =>
    request<Tenant>(`/tenants/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  deleteTenant: (id: string) =>
    request<void>(`/tenants/${id}`, { method: "DELETE" }),

  createLease: (tenantId: string, input: LeaseInput) =>
    request<Lease>(`/tenants/${tenantId}/leases`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateLease: (id: string, input: LeaseInput) =>
    request<Lease>(`/leases/${id}`, { method: "PUT", body: JSON.stringify(input) }),
  deleteLease: (id: string) =>
    request<void>(`/leases/${id}`, { method: "DELETE" }),

  listTransactions: (propertyId: string) =>
    request<Transaction[]>(`/properties/${propertyId}/transactions`),
  createTransaction: (propertyId: string, input: TransactionInput) =>
    request<Transaction>(`/properties/${propertyId}/transactions`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateTransaction: (id: string, input: TransactionInput) =>
    request<Transaction>(`/transactions/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  deleteTransaction: (id: string) =>
    request<void>(`/transactions/${id}`, { method: "DELETE" }),

  listInsurance: (propertyId: string) =>
    request<InsurancePolicy[]>(`/properties/${propertyId}/insurance`),
  createInsurance: (propertyId: string, input: InsuranceInput) =>
    request<InsurancePolicy>(`/properties/${propertyId}/insurance`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  deleteInsurance: (id: string) =>
    request<void>(`/insurance/${id}`, { method: "DELETE" }),

  listMessages: (propertyId: string) =>
    request<Message[]>(`/properties/${propertyId}/messages`),
  sendMessage: (tenantId: string, input: MessageInput) =>
    request<Message>(`/tenants/${tenantId}/messages`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  sendProviders: (tenantId: string) =>
    request<Message>(`/tenants/${tenantId}/messages/providers`, { method: "POST" }),
  previewProviders: (propertyId: string) =>
    request<{ body: string }>(`/properties/${propertyId}/providers/message`),

  broadcast: (body: string) =>
    request<BroadcastResult>("/broadcast", {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
  broadcastRecipients: () =>
    request<BroadcastRecipient[]>("/broadcast/recipients"),

  listProviders: (propertyId: string) =>
    request<Provider[]>(`/properties/${propertyId}/providers`),
  fetchProviderMetadata: (homepage: string) =>
    request<ProviderFetchResult>("/providers/fetch", {
      method: "POST",
      body: JSON.stringify({ homepage }),
    }),
  createProvider: (propertyId: string, input: ProviderInput) =>
    request<Provider>(`/properties/${propertyId}/providers`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateProvider: (id: string, input: ProviderInput) =>
    request<Provider>(`/providers/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  deleteProvider: (id: string) =>
    request<void>(`/providers/${id}`, { method: "DELETE" }),

  uploadAttachment: async (file: File): Promise<Attachment> => {
    const form = new FormData();
    form.append("file", file);
    const res = await httpFetch("/attachments", { method: "POST", body: form });
    if (!res.ok) throw await toError(res, "upload failed");
    return res.json();
  },
  attachmentUrl: (id: string) => `/api/attachments/${id}`,

  listInbox: () => request<InboxItem[]>("/inbox"),
  inboxStatus: () => request<{ last_poll: string | null }>("/inbox/status"),
  pollInbox: () =>
    request<{ ingested: number; last_poll: string | null }>("/inbox/poll", {
      method: "POST",
    }),
  assignInbox: (id: string, input: InboxAssignInput) =>
    request<Transaction>(`/inbox/${id}/assign`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  dismissInbox: (id: string) =>
    request<void>(`/inbox/${id}/dismiss`, { method: "POST" }),
};

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
  }).format(value);
}

/// Format an ISO timestamp as an absolute date and time, e.g. "Aug 14, 2026, 3:45 PM".
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/// Format an ISO timestamp as a short relative time, e.g. "5 minutes ago".
export function formatTimeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return "";
  }
  const seconds = Math.round((then - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, secs] of units) {
    if (abs >= secs) {
      return rtf.format(Math.round(seconds / secs), unit);
    }
  }
  return rtf.format(seconds, "second");
}

/// Format a US phone number as "(123) 456-7890". A country-code prefix is kept
/// as a leading "+<code> " and any leftover digits (e.g. an extension) are
/// appended, so every value renders with a consistent "(area) " grouping.
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) {
    return phone;
  }
  const extra = digits.length > 10 ? digits.slice(0, digits.length - 10) : "";
  const local = digits.slice(digits.length - 10);
  const formatted = `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6)}`;
  return extra ? `+${extra} ${formatted}` : formatted;
}

/// Progressively format phone input as the user types, e.g. "(123) 456-7890".
/// Only formats up to 10 digits; anything longer is returned as raw digits.
export function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length > 10) {
    return value;
  }
  if (digits.length < 4) {
    return digits;
  }
  if (digits.length < 7) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  }
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/// Single source of truth for a property's display address: "street, city, ST zip".
/// The street is dropped when it merely repeats the property name (case-insensitive),
/// since names are often the street address itself.
export function formatPropertyAddress(
  property: Pick<Property, "name" | "address" | "city" | "state" | "zip">,
): string {
  const street =
    property.address.trim().toLowerCase() === property.name.trim().toLowerCase()
      ? ""
      : property.address;
  const cityZip = [property.city, [property.state, property.zip].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  return [street, cityZip].filter(Boolean).join(", ");
}

// Shared React Query options for slow-changing reference data. Kept fresh for
// the whole session (staleTime: Infinity); cross-reload refetches are gated by
// the ETag hash in cachedRequest, so the network is hit only when data changes.
export const statesQueryOptions = {
  queryKey: ["states"] as const,
  queryFn: api.states,
  staleTime: Infinity,
  gcTime: Infinity,
};

// Years with transaction activity, for the data-driven year filters. Merged
// with the current year at the call site so a default is always available.
export const yearsQueryOptions = {
  queryKey: ["years"] as const,
  queryFn: api.years,
};

export function categoriesQueryOptions(kind: PropertyKind) {
  return {
    queryKey: ["categories", kind] as const,
    queryFn: () => api.categories(kind),
    staleTime: Infinity,
    gcTime: Infinity,
  };
}

// Editable dropdown lists (provider kinds). Kept fresh for the session;
// cross-reload refetches are gated by the ETag hash in cachedRequest.
export function optionListQueryOptions(list: OptionListName) {
  return {
    queryKey: ["option-list", list] as const,
    queryFn: () => api.optionList(list),
    staleTime: Infinity,
    gcTime: Infinity,
  };
}
