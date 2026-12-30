import { Navigate, useSearchParams } from "react-router";

import { useUser } from "../../api/session";
import { Loading } from "../../components/States";
import useTitle from "../../hooks/useTitle";
import Dashboard from "./Dashboard";
import Landing from "./Landing";

function HomePage() {
  useTitle();
  const user = useUser();
  const [searchParams] = useSearchParams();

  // Links from before there were routes look like /?problem=<id>
  const id = searchParams.get("problem");
  if (id) return <Navigate to={`/problems/${encodeURIComponent(id)}`} replace />;

  if (user === undefined) {
    return (
      <main className="page">
        <Loading />
      </main>
    );
  }
  return user ? <Dashboard userId={user.id} username={user.username} /> : <Landing />;
}

export default HomePage;
