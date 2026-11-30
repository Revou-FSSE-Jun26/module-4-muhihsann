"use client";

/**
 * Board members (task 23.6, R12, R19.1, FE-06, FE-20). Everyone sees who is on the board and
 * their role. Admins add people by email, change roles, and remove members. The API refuses a
 * change that would leave the board with no Admin (R12.6) and the panel shows that message.
 */
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Avatar from "@/components/shared/Avatar";
import BaseBadge from "@/components/shared/BaseBadge";
import BaseButton from "@/components/shared/BaseButton";
import BaseModal from "@/components/shared/BaseModal";
import FormAlert from "@/components/shared/FormAlert";
import SelectField from "@/components/shared/SelectField";
import TextField from "@/components/shared/TextField";
import { useAuth } from "@/context/AuthContext";
import { useErrorHandler } from "@/hooks/useErrorHandler";
import { apiClient } from "@/lib/apiClient";
import { isApiError } from "@/lib/errors";
import { can, roleLabel } from "@/lib/permissions";
import { showSuccess } from "@/lib/toast";
import { validateEmail } from "@/lib/validation";
import type { Member, Role } from "@/types";

const ROLE_OPTIONS = [
  { value: "member", label: roleLabel.member },
  { value: "admin", label: roleLabel.admin },
];

export default function MembersPanel({
  boardId,
  role,
  initialMembers,
  onClose,
}: {
  boardId: string;
  role: Role;
  initialMembers: Member[];
  onClose: () => void;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { handleError } = useErrorHandler();
  const canManage = can(role, "members.manage");
  const [members, setMembers] = useState(initialMembers);
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<Role>("member");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [panelError, setPanelError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPanelError(null);
    const found = validateEmail(email);
    setEmailError(found);
    if (found) return;
    setAdding(true);
    try {
      const member = await apiClient<Member>(`/api/boards/${boardId}/members`, {
        method: "POST",
        body: { email: email.trim(), role: newRole },
      });
      setMembers((list) => [...list, member]);
      setEmail("");
      setNewRole("member");
      showSuccess(`${member.name} added as ${roleLabel[member.role]}`);
      router.refresh(); // top-bar avatars and the assignee lists
    } catch (error) {
      // 404 unknown email, 409 already a member: both belong under the email field (R12.3).
      const message = handleError(error, { toast: false });
      if (isApiError(error) && (error.statusCode === 404 || error.statusCode === 409)) setEmailError(error.message);
      else setEmailError(message);
    } finally {
      setAdding(false);
    }
  }

  async function changeRole(member: Member, next: Role) {
    setPanelError(null);
    setBusyId(member.user_id);
    try {
      const saved = await apiClient<Member>(`/api/boards/${boardId}/members/${member.user_id}`, {
        method: "PATCH",
        body: { role: next },
      });
      setMembers((list) => list.map((m) => (m.user_id === saved.user_id ? saved : m)));
      showSuccess(`${saved.name} is now ${roleLabel[saved.role]}`);
      router.refresh(); // if you changed your own role, the board's controls change too
    } catch (error) {
      setPanelError(handleError(error, { toast: false }));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(member: Member) {
    setPanelError(null);
    setBusyId(member.user_id);
    try {
      await apiClient(`/api/boards/${boardId}/members/${member.user_id}`, { method: "DELETE" });
      showSuccess(member.user_id === user?.id ? "You left the board" : `${member.name} removed`);
      if (member.user_id === user?.id) {
        router.push("/");
        router.refresh();
        return;
      }
      setMembers((list) => list.filter((m) => m.user_id !== member.user_id));
      router.refresh();
    } catch (error) {
      setPanelError(handleError(error, { toast: false }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <BaseModal
      open
      onClose={onClose}
      title="Members"
      description={`${members.length} ${members.length === 1 ? "person" : "people"} on this board`}
    >
      <ul className="flex flex-col divide-y divide-line">
        {members.map((m) => (
          <li key={m.user_id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0">
            <Avatar id={m.user_id} name={m.name} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {m.name}
                {m.user_id === user?.id && <span className="font-normal text-ink-500"> (you)</span>}
              </p>
              <p className="truncate text-xs text-ink-500">{m.email}</p>
            </div>
            {canManage ? (
              <div className="flex items-end gap-2">
                <SelectField
                  label={`Role for ${m.name}`}
                  className="w-28 [&>label]:sr-only"
                  value={m.role}
                  disabled={busyId === m.user_id}
                  onChange={(e) => void changeRole(m, e.target.value as Role)}
                  options={ROLE_OPTIONS}
                />
                <BaseButton
                  variant="secondary"
                  size="sm"
                  loading={busyId === m.user_id}
                  onClick={() => void remove(m)}
                  aria-label={m.user_id === user?.id ? "Leave this board" : `Remove ${m.name}`}
                >
                  {m.user_id === user?.id ? "Leave" : "Remove"}
                </BaseButton>
              </div>
            ) : (
              <BaseBadge color={m.role === "admin" ? "brand" : "gray"}>{roleLabel[m.role]}</BaseBadge>
            )}
          </li>
        ))}
      </ul>

      {panelError && (
        <div className="mt-3">
          <FormAlert message={panelError} />
        </div>
      )}

      {canManage && (
        <form noValidate onSubmit={add} className="mt-5 border-t border-line pt-5">
          <p className="text-sm font-bold">Add someone</p>
          <p className="mt-0.5 text-xs text-ink-500">They need a RevoTask account. Users can add and move cards; Admins can do everything.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px_auto] sm:items-start">
            <TextField
              label="Email"
              type="email"
              placeholder="teammate@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(undefined);
              }}
              error={emailError}
            />
            <SelectField label="Role" value={newRole} onChange={(e) => setNewRole(e.target.value as Role)} options={ROLE_OPTIONS} />
            <BaseButton type="submit" loading={adding} className="sm:mt-[22px]">
              Add
            </BaseButton>
          </div>
        </form>
      )}
    </BaseModal>
  );
}
