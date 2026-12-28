import { VERDICTS } from "codedex-shared/contracts";
import { useEffect } from "react";
import { useSearchParams } from "react-router";

import SubmissionList from "../../components/SubmissionList";
import Languages from "../../constants/Languages";
import { VERDICT_NAMES } from "../../constants/Verdicts";
import useTitle from "../../hooks/useTitle";
import { readPage } from "../../utils/page";

/** Everything the user has submitted. */
function SubmissionsPage() {
  useTitle("Submissions");
  const [searchParams, setSearchParams] = useSearchParams();
  const status = VERDICTS.find((verdict) => verdict === searchParams.get("status"));
  const language = Languages.find(({ value }) => value === searchParams.get("language"))?.value;

  // The page links are at the bottom
  const page = readPage(searchParams);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  const setFilter = (name: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page"); // other filters, other pages
    setSearchParams(next);
  };

  return (
    <main className="page">
      <h1 className="mb-5">Your submissions</h1>
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="select select-bordered select-sm" aria-label="Verdict" value={status ?? ""} onChange={(e) => setFilter("status", e.target.value)}>
          <option value="">Any verdict</option>
          {VERDICTS.map((verdict) => (
            <option key={verdict} value={verdict}>
              {VERDICT_NAMES[verdict]}
            </option>
          ))}
        </select>
        <select className="select select-bordered select-sm" aria-label="Language" value={language ?? ""} onChange={(e) => setFilter("language", e.target.value)}>
          <option value="">Any language</option>
          {Languages.map(({ value, languageName }) => (
            <option key={value} value={value}>
              {languageName}
            </option>
          ))}
        </select>
      </div>
      <SubmissionList status={status} language={language} pages="address" />
    </main>
  );
}

export default SubmissionsPage;
