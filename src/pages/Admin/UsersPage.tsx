import { type Role, ROLES } from "codedex-shared/contracts";
import { Link } from "react-router";

import { useAdminUsers } from "../../api/admin";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { fullTime } from "../../utils/format";
import { FilterSelect, FilterText, Table } from "./parts";

// eslint-disable-next-line react-refresh/only-export-components
export const ROLE_NAMES: Record<Role, string> = { user: "User", setter: "Problem setter", moderator: "Moderator", admin: "Admin", "super-admin": "Super admin" };
// eslint-disable-next-line react-refresh/only-export-components
export const roleName = (role: string) => ROLE_NAMES[role as Role] ?? role;

function UsersPage() {
  useTitle("Users");
  const { page, get, oneOf, set } = useFilters();
  const role = oneOf("role", ROLES);
  const status = oneOf("status", ["active", "suspended"]);
  const query = useAdminUsers({ page, search: get("search"), role, status });
  return (
    <>
      <h1 className="mb-5">Users</h1>
      <div className="mb-4 flex flex-wrap gap-2" role="search">
        <FilterText label="Start of a username or email" value={get("search")} onSearch={(search) => set({ search })} />
        <FilterSelect label="Role" any="Any role" value={role} options={ROLES.map((value) => ({ value, name: ROLE_NAMES[value] }))} onChange={(role) => set({ role })} />
        <FilterSelect
          label="Status"
          any="Active and suspended"
          value={status}
          options={[
            { value: "active", name: "Active" },
            { value: "suspended", name: "Suspended" },
          ]}
          onChange={(status) => set({ status })}
        />
      </div>
      <Table
        query={query}
        page={page}
        name={["user", "users"]}
        empty="No user matches these filters."
        columns={["Username", "Email", "Roles", "Joined", "Two-factor", "Status"]}
        row={({ id, username, email, roles, createdAt, twoFactor, suspension }) => (
          <tr key={id}>
            <td>
              <Link className="font-medium hover:underline" to={`/admin/users/${id}`}>
                {username}
              </Link>
            </td>
            <td>{email}</td>
            <td>{roles.map(roleName).join(", ")}</td>
            <td title={fullTime(createdAt)}>{new Date(createdAt).toLocaleDateString("en", { dateStyle: "medium" })}</td>
            <td>{twoFactor ? "On" : "Off"}</td>
            <td>{suspension ? <span className="ws-chip ws-hard">Suspended</span> : <span className="ws-chip ws-easy">Active</span>}</td>
          </tr>
        )}
      />
    </>
  );
}

export default UsersPage;
