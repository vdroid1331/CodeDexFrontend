import "./admin.css";

import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router";

import { useUser } from "../../api/session";
import AIPage from "./AIPage";
import AuditPage from "./AuditPage";
import ContestEditorPage from "./contest/ContestEditorPage";
import ContestsPage from "./contest/ContestsPage";
import DashboardPage from "./DashboardPage";
import JudgePage from "./JudgePage";
import ProblemEditorPage from "./problem/ProblemEditorPage";
import ProblemsPage from "./ProblemsPage";
import RejudgesPage from "./RejudgesPage";
import ReportsPage from "./ReportsPage";
import { sectionsOf } from "./sections";
import SettingsPage from "./SettingsPage";
import SubmissionsPage from "./SubmissionsPage";
import UserPage from "./UserPage";
import UsersPage from "./UsersPage";

/** Shows only what the user may open. */
function Layout() {
  const user = useUser();
  const { pathname } = useLocation();
  const sections = sectionsOf(user);
  const [, , path] = pathname.split("/");
  // Part of the submissions
  const isAllowed = sections.some((section) => section.path === (path === "rejudges" ? "submissions" : path));

  return (
    <main className="page admin">
      {user?.needsTwoFactor && (
        <p className="card-box mb-5" role="status">
          Some of your rights only work once two-factor login is on.{" "}
          <Link className="link" to="/settings">
            Turn it on in your settings
          </Link>
          .
        </p>
      )}
      {sections.length > 0 && (
        <nav className="admin-nav" aria-label="Admin panel">
          {sections.map(({ path, name }) => (
            <NavLink key={path} to={`/admin/${path}`} className="ws-link">
              {name}
            </NavLink>
          ))}
        </nav>
      )}
      {isAllowed ? <Outlet /> : sections.length > 0 && !path ? <Navigate to={sections[0].path} replace /> : <h1>You can't open this page</h1>}
    </main>
  );
}

function AdminPages() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={null} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="problems" element={<ProblemsPage />} />
        <Route path="problems/:id" element={<ProblemEditorPage />} />
        <Route path="contests" element={<ContestsPage />} />
        <Route path="contests/:id" element={<ContestEditorPage />} />
        <Route path="submissions" element={<SubmissionsPage />} />
        <Route path="rejudges" element={<RejudgesPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="users/:id" element={<UserPage />} />
        <Route path="judge" element={<JudgePage />} />
        <Route path="ai" element={<AIPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="*" element={null} />
      </Route>
    </Routes>
  );
}

export default AdminPages;
