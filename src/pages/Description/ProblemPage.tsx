import { useEffect, useState } from "react";
import { useParams } from "react-router";

import { fetchProblem, Problem } from "../../api";
import errorMessage from "../../utils/errorMessage";
import ProblemDescription from "./ProblemDescription";

/** Loads the problem in the URL. */
function ProblemPage() {
  const { idOrSlug = "" } = useParams();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let left = false;
    setProblem(null);
    setError("");
    fetchProblem(idOrSlug)
      .then((loaded) => !left && setProblem(loaded))
      .catch((error) => !left && setError(errorMessage(error)));
    return () => {
      left = true;
    };
  }, [idOrSlug]);

  if (!problem) return <p className="p-8">{error || "Loading…"}</p>;
  return <ProblemDescription problem={problem} />;
}

export default ProblemPage;
