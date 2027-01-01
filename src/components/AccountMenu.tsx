import { useState } from "react";
import { Link, useLocation } from "react-router";

import { logOut, useUser } from "../api/session";
import { canOpenAdmin } from "../pages/Admin/sections";
import errorMessage from "../utils/errorMessage";
import { loginPath } from "../utils/nextPath";

/** Nobody wants to come back to these after logging in. */
const LOGIN_PAGES = ["/login", "/register", "/verify-email", "/forgot-password", "/reset-password"];

/** Who is logged in, or a link to log in. */
function AccountMenu({ className = "btn btn-ghost btn-sm" }: { className?: string }) {
  const user = useUser();
  const { pathname, search } = useLocation();
  const [error, setError] = useState("");

  if (user === undefined) return null;
  if (user === null) {
    return (
      <Link className={className} to={LOGIN_PAGES.includes(pathname) ? "/login" : loginPath(pathname + search)}>
        Log in
      </Link>
    );
  }
  return (
    <div className="dropdown dropdown-end">
      <button className={className} aria-haspopup="true" aria-label={`Account of ${user.username}`}>
        <span className="max-md:hidden">{user.username}</span>
        {/* Phones have no room for the whole name */}
        <span className="grid h-7 w-7 place-items-center rounded-full bg-primary uppercase text-primary-content md:hidden">
          {user.username[0]}
        </span>
      </button>
      <ul tabIndex={0} className="menu dropdown-content z-20 mt-2 w-48 rounded-box bg-base-200 p-2 text-base-content shadow">
        <li>
          <Link to={`/u/${encodeURIComponent(user.username)}`}>Profile</Link>
        </li>
        <li>
          <Link to="/submissions">Submissions</Link>
        </li>
        <li>
          <Link to="/interviews">Interviews</Link>
        </li>
        <li>
          <Link to="/loops">Interview loops</Link>
        </li>
        <li>
          <Link to="/tests">Timed tests</Link>
        </li>
        <li>
          <Link to="/stories">Stories</Link>
        </li>
        <li>
          <Link to="/problems?bookmarked=true">Bookmarks</Link>
        </li>
        <li>
          <Link to="/notes">Notes</Link>
        </li>
        <li>
          <Link to={`/discuss?author=${user.id}`}>Posts</Link>
        </li>
        <li>
          <Link to="/notifications">Notifications</Link>
        </li>
        <li>
          <Link to="/coins">Coins</Link>
        </li>
        <li>
          <Link to="/premium">Premium</Link>
        </li>
        <li>
          <Link to="/settings">Settings</Link>
        </li>
        {canOpenAdmin(user) && (
          <li>
            <Link to="/admin">Admin panel</Link>
          </li>
        )}
        <li>
          <button onClick={() => logOut().catch((error) => setError(errorMessage(error)))}>Log out</button>
        </li>
        {error && (
          <li role="alert" className="p-2 text-sm text-error">
            {error}
          </li>
        )}
      </ul>
    </div>
  );
}

export default AccountMenu;
