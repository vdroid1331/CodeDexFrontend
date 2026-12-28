import "./App.css";

import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useSearchParams } from "react-router";

import Navbar from "./components/Navbar";
import SideBar from "./components/SideBar";
import ProblemPage from "./pages/Description/ProblemPage";
import ProblemList from "./pages/Problems/ProblemList";
import LoginPage from "./pages/Account/LoginPage";
import { ForgotPasswordPage, ResetPasswordPage } from "./pages/Account/PasswordPages";
import RegisterPage from "./pages/Account/RegisterPage";
import VerifyEmailPage from "./pages/Account/VerifyEmailPage";

const SettingsPage = lazy(() => import("./pages/Account/SettingsPage"));

/** Links from before there were routes look like /?problem=<id> */
function Home() {
  const [searchParams] = useSearchParams();
  const id = searchParams.get("problem");
  return <Navigate to={id ? `/problems/${encodeURIComponent(id)}` : "/problems"} replace />;
}

/** The problem page is not in here: it uses the whole window. */
function WithNavbar() {
  return (
    <>
      <Navbar />
      <SideBar />
      <Suspense fallback={<p className="p-8">Loading…</p>}>
        <Outlet />
      </Suspense>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/problems/:idOrSlug" element={<ProblemPage />} />
        <Route element={<WithNavbar />}>
          <Route path="/" element={<Home />} />
          <Route path="/problems" element={<ProblemList />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<p className="p-8">Page not found</p>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
