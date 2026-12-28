import "./App.css";

import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from "react-router";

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

function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <SideBar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/problems" element={<ProblemList />} />
        <Route path="/problems/:idOrSlug" element={<ProblemPage />} />
        <Route path="*" element={<p className="p-8">Page not found</p>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
