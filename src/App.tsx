import "./App.css";

import { BrowserRouter, Navigate, Outlet, Route, Routes, useSearchParams } from "react-router";

import Navbar from "./components/Navbar";
import SideBar from "./components/SideBar";
import ProblemPage from "./pages/Description/ProblemPage";
import ProblemList from "./pages/Problems/ProblemList";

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
      <Outlet />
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
          <Route path="*" element={<p className="p-8">Page not found</p>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
