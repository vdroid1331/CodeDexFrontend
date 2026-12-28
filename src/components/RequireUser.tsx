import { Navigate, Outlet, useLocation } from "react-router";

import { useUser } from "../api/session";
import { loginPath } from "../utils/nextPath";
import { Loading } from "./States";

/** Pages inside are only for users who are logged in. Others come back after they did. */
function RequireUser() {
  const user = useUser();
  const { pathname, search } = useLocation();
  if (user === null) return <Navigate to={loginPath(pathname + search)} replace />;
  if (user === undefined) {
    return (
      <main className="page">
        <Loading />
      </main>
    );
  }
  return <Outlet />;
}

export default RequireUser;
