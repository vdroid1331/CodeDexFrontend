import { useQueryClient } from "@tanstack/react-query";
import { type AdminUserDetails, type Role, ROLES } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { endSessionsOf, setRoles, setStatus, useAdminUser } from "../../api/admin";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { fullTime } from "../../utils/format";
import { ConfirmDialog, ErrorText } from "./parts";
import { can } from "./sections";
import { ROLE_NAMES, roleName } from "./UsersPage";

/** Days until a suspension ends by itself. */
const DURATIONS = [
  { days: 1, name: "1 day" },
  { days: 7, name: "7 days" },
  { days: 30, name: "30 days" },
  { days: 0, name: "Until someone ends it" },
];

function SuspendDialog({ user, onDone, onClose }: { user: AdminUserDetails; onDone: () => Promise<void>; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(7);
  const suspend = async () => {
    const until = days ? new Date(Date.now() + days * 24 * 3600 * 1000).toISOString() : undefined;
    await setStatus(user.id, { status: "suspended", reason, until });
    await onDone();
  };
  return (
    <ConfirmDialog title={`Suspend ${user.username}`} confirm="Suspend" isDangerous disabled={!reason.trim()} onConfirm={suspend} onClose={onClose}>
      <label className="flex flex-col gap-1 text-sm">
        Reason, which the user will see
        <textarea className="textarea textarea-bordered" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        For how long
        <select className="select select-bordered select-sm" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {DURATIONS.map(({ days, name }) => (
            <option key={days} value={days}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p className="ws-muted text-sm">This logs them out everywhere at once.</p>
    </ConfirmDialog>
  );
}

function Roles({ user, isEditable, onDone }: { user: AdminUserDetails; isEditable: boolean; onDone: () => Promise<void> }) {
  const [roles, setSelected] = useState(user.roles);
  const [isAsking, setIsAsking] = useState(false);
  if (!isEditable) return <p>{user.roles.map(roleName).join(", ")}</p>;

  const isChanged = [...roles].sort().join() !== [...user.roles].sort().join();
  return (
    <>
      <div className="flex flex-col gap-2">
        {ROLES.map((role) => (
          <label key={role} className="ws-check">
            <input
              type="checkbox"
              checked={roles.includes(role)}
              disabled={role === "user"} // everybody has this one
              onChange={(e) => setSelected(e.target.checked ? [...roles, role] : roles.filter((name) => name !== role))}
            />
            {ROLE_NAMES[role]}
          </label>
        ))}
      </div>
      <button className="btn btn-sm self-start" disabled={!isChanged} onClick={() => setIsAsking(true)}>
        Save the roles
      </button>
      {isAsking && (
        <ConfirmDialog
          title={`Change the roles of ${user.username}`}
          confirm="Change"
          onClose={() => setIsAsking(false)}
          onConfirm={async () => {
            await setRoles(user.id, roles as Role[]);
            await onDone();
          }}
        >
          <p>
            From {user.roles.map(roleName).join(", ")} to {roles.map(roleName).join(", ")}.
          </p>
          <p className="ws-muted text-sm">Moderators and admins can only use their rights once they have turned on two-factor login.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function Details({ user, onDone }: { user: AdminUserDetails; onDone: () => Promise<void> }) {
  const me = useUser();
  const { run, isBusy, error } = useAction();
  const [isSuspending, setIsSuspending] = useState(false);
  const isMe = me?.id === user.id;
  const { suspension } = user;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1>{user.username}</h1>
        {suspension ? <span className="ws-chip ws-hard">Suspended</span> : <span className="ws-chip ws-easy">Active</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          <Link className="btn btn-sm" to={`/u/${user.username}`}>
            Profile
          </Link>
          {can(me, "submission:read:any") && (
            <Link className="btn btn-sm" to={`/admin/submissions?user=${user.id}`}>
              Submissions
            </Link>
          )}
          {can(me, "audit:read") && (
            <>
              <Link className="btn btn-sm" to={`/admin/audit?actor=${user.id}`}>
                What they did
              </Link>
              <Link className="btn btn-sm" to={`/admin/audit?target=user:${user.id}`}>
                What was done to them
              </Link>
            </>
          )}
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="admin-pair">
        <section className="card-box admin-form" aria-label="Account">
          <h2>Account</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="ws-muted">Email</dt>
            <dd className="break-all">{user.email}</dd>
            <dt className="ws-muted">Joined</dt>
            <dd>{fullTime(user.createdAt)}</dd>
            <dt className="ws-muted">Two-factor login</dt>
            <dd>{user.twoFactor ? "On" : "Off"}</dd>
            <dt className="ws-muted">Also logs in with</dt>
            <dd>{user.providers.join(", ") || "–"}</dd>
            <dt className="ws-muted">Logged in on</dt>
            <dd>
              {user.sessions} {user.sessions === 1 ? "device" : "devices"}
            </dd>
          </dl>
          {!isMe && (
            <button className="btn btn-sm self-start" disabled={isBusy || user.sessions === 0} onClick={() => run(() => endSessionsOf(user.id).then(onDone))}>
              Log out everywhere
            </button>
          )}
        </section>
        <section className="card-box admin-form" aria-label="Roles">
          <h2>Roles</h2>
          <Roles key={user.roles.join()} user={user} isEditable={!isMe && can(me, "role:assign")} onDone={onDone} />
          {isMe && <p className="ws-muted text-sm">Nobody can change their own roles or suspend themselves.</p>}
        </section>
        {!isMe && (
          <section className="card-box admin-form" aria-label="Suspension">
            <h2>Suspension</h2>
            {suspension ? (
              <>
                <p>{suspension.reason || "Without a reason"}</p>
                <p className="ws-muted text-sm">{suspension.until ? `Ends on ${fullTime(suspension.until)}` : "Until someone ends it"}</p>
                <button className="btn btn-sm self-start" disabled={isBusy} onClick={() => run(() => setStatus(user.id, { status: "active" }).then(onDone))}>
                  End the suspension
                </button>
              </>
            ) : (
              <button className="btn btn-error btn-outline btn-sm self-start" onClick={() => setIsSuspending(true)}>
                Suspend…
              </button>
            )}
          </section>
        )}
      </div>
      {isSuspending && <SuspendDialog user={user} onDone={onDone} onClose={() => setIsSuspending(false)} />}
    </>
  );
}

function UserPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const { data, error, refetch } = useAdminUser(id);
  useTitle(data?.username ?? "User");
  return (
    <>
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/admin/users">
        <Icon name="back" />
        Users
      </Link>
      {data ? <Details user={data} onDone={() => queryClient.invalidateQueries({ queryKey: ["admin"] })} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </>
  );
}

export default UserPage;
