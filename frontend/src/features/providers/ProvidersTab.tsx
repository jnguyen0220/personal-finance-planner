"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  api,
  formatPhone,
  formatPhoneInput,
  optionListQueryOptions,
  type Provider,
  type ProviderInput,
  type Tenant,
} from "@/lib/api";
import { Field } from "@/components/ui/Field";
import { DeleteButton } from "@/components/ui/DeleteButton";
import { EditButton } from "@/components/ui/EditButton";
import { Modal } from "@/components/ui/Modal";

export function ProvidersTab({
  propertyId,
  tenants,
  propertyKind,
}: {
  propertyId: string;
  tenants: Tenant[];
  propertyKind: string;
}) {
  const queryClient = useQueryClient();
  const currentTenants = useMemo(() => tenants.filter((t) => t.is_current), [tenants]);
  const { data: kinds = [] } = useQuery(optionListQueryOptions("provider_kinds"));

  // Default to the first backend-provided kind rather than a hardcoded value.
  const [kind, setKind] = useState("");
  const selectedKind = kind || kinds[0] || "";
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [homepage, setHomepage] = useState("");
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Provider | null>(null);

  const [tenantId, setTenantId] = useState(currentTenants[0]?.id ?? "");
  const [sendMsg, setSendMsg] = useState<string | null>(null);

  const { data: providers = [] } = useQuery({
    queryKey: ["providers", propertyId],
    queryFn: () => api.listProviders(propertyId),
  });

  async function fetchProviderMetadata() {
    if (!homepage.trim()) {
      setErr("Enter a homepage before fetching provider details.");
      return;
    }
    setErr(null);
    setFetching(true);
    try {
      const result = await api.fetchProviderMetadata(homepage);
      setHomepage(result.homepage);
      if (result.name) setName(result.name);
      if (result.phone) setPhone(formatPhoneInput(result.phone));
      if (result.kind && kinds.includes(result.kind)) setKind(result.kind);
      setUpdatedAt(result.updated_at);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setFetching(false);
    }
  }

  function openAddProvider() {
    setErr(null);
    setKind(kinds[0] ?? "");
    setName("");
    setPhone("");
    setHomepage("");
    setUpdatedAt(null);
    setEditing(null);
    setAdding(true);
  }

  function openEditProvider(provider: Provider) {
    setErr(null);
    setKind(provider.kind);
    setName(provider.name);
    setPhone(provider.phone ? formatPhoneInput(provider.phone) : "");
    setHomepage(provider.homepage);
    setUpdatedAt(provider.updated_at || null);
    setAdding(false);
    setEditing(provider);
  }

  async function addProvider(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const input: ProviderInput = { kind: selectedKind, name, phone, homepage };
      await api.createProvider(propertyId, input);
      setName("");
      setPhone("");
      setHomepage("");
      setUpdatedAt(null);
      await queryClient.invalidateQueries({ queryKey: ["providers", propertyId] });
      setAdding(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function updateProvider(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setErr(null);
    setSaving(true);
    try {
      const input: ProviderInput = { kind: selectedKind, name, phone, homepage };
      await api.updateProvider(editing.id, input);
      await queryClient.invalidateQueries({ queryKey: ["providers", propertyId] });
      setEditing(null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function removeProvider(id: string) {
    await api.deleteProvider(id);
    await queryClient.invalidateQueries({ queryKey: ["providers", propertyId] });
  }

  const send = useMutation({
    mutationFn: () => api.sendProviders(tenantId),
    onSuccess: async (m) => {
      setSendMsg(
        m.status === "sent"
          ? "Utility info sent to tenant."
          : `Could not send: ${m.error ?? "unknown error"}`,
      );
      await queryClient.invalidateQueries({ queryKey: ["messages", propertyId] });
    },
    onError: (e) => setSendMsg((e as Error).message),
  });

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold">Utility providers</h2>
          <p className="mt-0.5 text-sm text-[var(--muted)]">Keep service contacts handy for this property.</p>
        </div>
        <button
          type="button"
          onClick={openAddProvider}
          className="btn-primary"
        >
          Add provider
        </button>
      </div>

      {propertyKind !== "personal" && (
        <div className="mb-6 card p-5">
          <div className="flex flex-wrap items-end gap-3">
            {currentTenants.length > 0 && (
              <Field label="Send utility info to">
                <select className="input" value={tenantId} onChange={(e) => setTenantId(e.target.value)}>
                  {currentTenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {`${t.first_name} ${t.last_name}`.trim()}
                      {t.phone ? ` · ${formatPhone(t.phone)}` : " · no phone"}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {currentTenants.length > 0 && (
              <button
                type="button"
                disabled={send.isPending || !tenantId}
                onClick={() => {
                  setSendMsg(null);
                  send.mutate();
                }}
                className="btn-primary"
              >
                {send.isPending ? "Sending…" : "Send to tenant"}
              </button>
            )}
            {sendMsg && <span className="pb-2 text-xs text-[var(--muted)]">{sendMsg}</span>}
          </div>
        </div>
      )}

      {providers.length === 0 ? (
        <div className="card px-4 py-8 text-center">
          <p className="text-sm font-medium">No providers yet</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Add a utility provider to keep its contact details available.
          </p>
        </div>
      ) : (
        <div className="table-card">
          <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="th">Utility</th>
                <th className="th">Provider</th>
                <th className="th hidden md:table-cell">Phone</th>
                <th className="th hidden lg:table-cell">Homepage</th>
                <th className="th hidden xl:table-cell">Updated</th>
                <th className="th" />
              </tr>
            </thead>
            <tbody>
              {providers.map((p) => (
                <tr key={p.id}>
                  <td className="td capitalize">{p.kind}</td>
                  <td className="td font-medium">{p.name}</td>
                  <td className="td hidden whitespace-nowrap text-[var(--muted)] md:table-cell">{p.phone ? formatPhone(p.phone) : "—"}</td>
                  <td className="td hidden max-w-[18rem] lg:table-cell">
                    {p.homepage ? (
                      <a
                        href={p.homepage}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate text-indigo-600 hover:underline"
                      >
                        {p.homepage}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="td hidden whitespace-nowrap text-[var(--muted)] xl:table-cell">
                    {p.updated_at ? new Date(p.updated_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="td text-right">
                    <div className="flex items-center justify-end gap-1">
                      <EditButton label="Edit utility provider" onEdit={() => openEditProvider(p)} />
                      <DeleteButton
                        label="Delete utility provider"
                        confirmMessage="Delete this utility provider?"
                        onDelete={() => removeProvider(p.id)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
      {adding && (
        <Modal
          title="Add utility provider"
          description="Enter a homepage to fill details automatically, then review the information before saving."
          onClose={() => setAdding(false)}
          onSubmit={addProvider}
          error={err}
          saving={saving}
          submitLabel="Add provider"
          size="wide"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">1. Find provider</p>
              <Field label="Provider homepage">
                <div className="flex gap-2">
                  <input
                    className="input w-full"
                    placeholder="https://exampleutility.com"
                    value={homepage}
                    onChange={(e) => {
                      setHomepage(e.target.value);
                      setUpdatedAt(null);
                    }}
                  />
                  <button
                    type="button"
                    disabled={fetching || !homepage.trim()}
                    onClick={fetchProviderMetadata}
                    className="btn-secondary whitespace-nowrap"
                  >
                    {fetching ? "Fetching…" : "Fetch details"}
                  </button>
                </div>
              </Field>
              <p className="mt-1.5 text-xs text-[var(--muted)]">
                Fetching checks the public website and fills the fields below. You can change every value.
              </p>
            </div>
            <div className="sm:col-span-2 border-t border-[var(--border)] pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">2. Review details</p>
            </div>
            <Field label="Utility">
              <select className="input w-full" value={selectedKind} onChange={(e) => setKind(e.target.value)}>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {k[0].toUpperCase() + k.slice(1)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Provider name">
              <input className="input w-full" value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field label="Phone">
              <input className="input w-full" value={phone} onChange={(e) => setPhone(formatPhoneInput(e.target.value))} />
            </Field>
            {updatedAt && (
              <Field label="Updated date">
                <input
                  className="input w-full"
                  value={new Date(updatedAt).toLocaleDateString()}
                  readOnly
                />
              </Field>
            )}
          </div>
        </Modal>
      )}
      {editing && (
        <Modal
          title="Edit utility provider"
          description="Update the provider's website and saved contact details."
          onClose={() => setEditing(null)}
          onSubmit={updateProvider}
          error={err}
          saving={saving}
          submitLabel="Save changes"
          size="wide"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Provider homepage">
                <div className="flex gap-2">
                  <input
                    className="input w-full"
                    placeholder="https://exampleutility.com"
                    value={homepage}
                    onChange={(e) => {
                      setHomepage(e.target.value);
                      setUpdatedAt(null);
                    }}
                  />
                  <button
                    type="button"
                    disabled={fetching || !homepage.trim()}
                    onClick={fetchProviderMetadata}
                    className="btn-secondary whitespace-nowrap"
                  >
                    {fetching ? "Fetching…" : "Refresh details"}
                  </button>
                </div>
              </Field>
            </div>
            <div className="sm:col-span-2 border-t border-[var(--border)] pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Saved details</p>
            </div>
            <Field label="Utility">
              <select className="input w-full" value={selectedKind} onChange={(e) => setKind(e.target.value)}>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {k[0].toUpperCase() + k.slice(1)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Provider name">
              <input className="input w-full" value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field label="Phone">
              <input className="input w-full" value={phone} onChange={(e) => setPhone(formatPhoneInput(e.target.value))} />
            </Field>
            {updatedAt && (
              <Field label="Updated date">
                <input
                  className="input w-full"
                  value={new Date(updatedAt).toLocaleDateString()}
                  readOnly
                />
              </Field>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
