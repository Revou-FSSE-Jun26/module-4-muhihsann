"use client";

/**
 * Companies (task 57, R27): group boards under the clients they're for. You create, rename, and
 * delete your own companies, and link boards you're an Admin of (PATCH /api/boards/<id>,
 * R27.4). Deleting a company unlinks its boards; the boards stay.
 */
import { Building, EllipsisVertical, Link2Off, PencilLine, Plus, Trash } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import Dropdown from "@/components/shared/Dropdown";
import FormAlert from "@/components/shared/FormAlert";
import IconButton from "@/components/shared/IconButton";
import IconTile from "@/components/shared/IconTile";
import MenuItem from "@/components/shared/MenuItem";
import TextField from "@/components/shared/TextField";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { fieldError } from "@/lib/errors";
import { can } from "@/lib/permissions";
import { showSuccess } from "@/lib/toast";
import type { Board, Company } from "@/types";

function NameForm({ company, onClose, onSaved }: { company?: Company; onClose: () => void; onSaved: (c: Company) => void }) {
  const { handleError } = useErrorHandler();
  const [name, setName] = useState(company?.name ?? "");
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = name.trim();
    const found = !value ? "Enter a company name." : value.length > 100 ? "Use 100 characters or fewer." : undefined;
    setError(found);
    if (found) return;
    setSaving(true);
    try {
      const saved = company
        ? await apiClient<Company>(`/api/companies/${company.id}`, { method: "PATCH", body: { name: value } })
        : await apiClient<Company>("/api/companies", { method: "POST", body: { name: value } });
      showSuccess(company ? "Company renamed" : `Company "${saved.name}" added`);
      onSaved({ ...saved, boards: saved.boards ?? company?.boards ?? [] });
      onClose();
    } catch (err) {
      const message = handleError(err, { toast: false });
      const onField = fieldError(err, "name");
      if (onField) setError(onField);
      else setFormError(message);
      setSaving(false);
    }
  }

  return (
    <BaseModal
      open
      onClose={onClose}
      title={company ? "Rename company" : "New company"}
      footer={
        <>
          <BaseButton variant="secondary" onClick={onClose}>
            Cancel
          </BaseButton>
          <BaseButton type="submit" form="company-form" loading={saving}>
            {company ? "Save" : "Add company"}
          </BaseButton>
        </>
      }
    >
      <form id="company-form" noValidate onSubmit={onSubmit} className="space-y-4">
        <TextField label="Company name" placeholder="Northwind Studio" value={name} onChange={(e) => setName(e.target.value)} error={error} />
        {formError && <FormAlert message={formError} />}
      </form>
    </BaseModal>
  );
}

export default function CompaniesView({ initialCompanies, boards }: { initialCompanies: Company[]; boards: Board[] }) {
  const router = useRouter();
  const { handleError } = useErrorHandler();
  const [companies, setCompanies] = useState(initialCompanies);
  const [form, setForm] = useState<{ company?: Company } | null>(null);
  const [deleting, setDeleting] = useState<Company | null>(null);
  const [busy, setBusy] = useState(false);

  // Boards you can link: you're an Admin, and they aren't under one of your companies yet.
  const linked = new Set(companies.flatMap((c) => c.boards.map((b) => b.id)));
  const linkable = boards.filter((b) => can(b.my_role, "board.manage") && !linked.has(b.id));

  async function link(company: Company, board: Pick<Board, "id" | "name">, companyId: string | null) {
    try {
      await apiClient(`/api/boards/${board.id}`, { method: "PATCH", body: { company_id: companyId } });
      setCompanies((list) =>
        list.map((c) =>
          c.id !== company.id
            ? c
            : { ...c, boards: companyId ? [...c.boards, { id: board.id, name: board.name }] : c.boards.filter((b) => b.id !== board.id) },
        ),
      );
      showSuccess(companyId ? `${board.name} added to ${company.name}` : `${board.name} removed from ${company.name}`);
      router.refresh();
    } catch (error) {
      handleError(error);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiClient(`/api/companies/${deleting.id}`, { method: "DELETE" });
      setCompanies((list) => list.filter((c) => c.id !== deleting.id));
      showSuccess(`Company "${deleting.name}" deleted`);
      setDeleting(null);
      router.refresh();
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <BaseButton onClick={() => setForm({})}>
        <Plus aria-hidden="true" size={16} strokeWidth={1.75} />
        New company
      </BaseButton>

      {companies.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
          <IconTile className="mx-auto">
            <Building size={18} strokeWidth={1.75} />
          </IconTile>
          <p className="mt-4 text-base font-bold">No companies yet</p>
          <p className="mt-1 text-sm text-ink-500">Add the clients you work for, then link their boards.</p>
        </div>
      ) : (
        <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
          {companies.map((company) => (
            <li key={company.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
              <div className="flex items-center gap-3">
                <IconTile size="sm">
                  <Building size={16} strokeWidth={1.75} />
                </IconTile>
                <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold">{company.name}</h2>
                <Dropdown
                  strategy="fixed"
                  width={180}
                  trigger={(props) => (
                    <IconButton label={`Options for ${company.name}`} size="sm" {...props}>
                      <EllipsisVertical aria-hidden="true" size={16} strokeWidth={1.75} />
                    </IconButton>
                  )}
                >
                  {(close) => (
                    <>
                      <MenuItem
                        icon={<PencilLine size={14} strokeWidth={1.75} />}
                        onClick={() => {
                          close();
                          setForm({ company });
                        }}
                      >
                        Rename
                      </MenuItem>
                      <MenuItem
                        tone="danger"
                        icon={<Trash size={14} strokeWidth={1.75} />}
                        onClick={() => {
                          close();
                          setDeleting(company);
                        }}
                      >
                        Delete company
                      </MenuItem>
                    </>
                  )}
                </Dropdown>
              </div>
              {company.boards.length === 0 ? (
                <p className="text-sm text-ink-500">No boards linked.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {company.boards.map((b) => (
                    <li key={b.id} className="flex items-center gap-2 text-sm">
                      <Link href={`/boards/${b.id}`} className="min-w-0 flex-1 truncate font-semibold text-brand-600 hover:text-brand-700">
                        {b.name}
                      </Link>
                      {can(boards.find((x) => x.id === b.id)?.my_role, "board.manage") && (
                        <IconButton label={`Remove ${b.name} from ${company.name}`} size="sm" onClick={() => void link(company, b, null)}>
                          <Link2Off aria-hidden="true" size={14} strokeWidth={1.75} />
                        </IconButton>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {linkable.length > 0 && (
                <Dropdown
                  strategy="fixed"
                  width={240}
                  trigger={(props) => (
                    <BaseButton variant="dashed" size="sm" className="w-full" {...props}>
                      <Plus aria-hidden="true" size={14} strokeWidth={1.75} />
                      Link a board
                    </BaseButton>
                  )}
                >
                  {(close) =>
                    linkable.map((b) => (
                      <MenuItem
                        key={b.id}
                        onClick={() => {
                          close();
                          void link(company, b, company.id);
                        }}
                      >
                        {b.name}
                      </MenuItem>
                    ))
                  }
                </Dropdown>
              )}
            </li>
          ))}
        </ul>
      )}

      {form && (
        <NameForm
          company={form.company}
          onClose={() => setForm(null)}
          onSaved={(saved) =>
            setCompanies((list) => (list.some((c) => c.id === saved.id) ? list.map((c) => (c.id === saved.id ? saved : c)) : [...list, saved]))
          }
        />
      )}
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete "${deleting?.name ?? ""}"?`}
        confirmLabel="Delete company"
        loading={busy}
        onConfirm={() => void confirmDelete()}
        onClose={() => setDeleting(null)}
      >
        <p>Its boards stay; they&apos;re just no longer grouped under it.</p>
      </ConfirmDialog>
    </div>
  );
}
