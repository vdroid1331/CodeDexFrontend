import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { useNames, useRejudges } from "../../api/admin";
import { titlesQuery } from "../../api/queries";
import Icon from "../../components/Icon";
import { VERDICT_NAMES } from "../../constants/Verdicts";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { languageName } from "../../utils/format";
import { Table, Time } from "./parts";
import problemName from "../../utils/problemName";

/** How far each rejudge is, and what it changed. */
function RejudgesPage() {
  useTitle("Judged again");
  const { page } = useFilters();
  const query = useRejudges({ page });
  const items = query.data?.items ?? [];
  const nameOf = useNames(items.map(({ actorId }) => actorId));
  const { data: problems } = useQuery(titlesQuery(items.map(({ problemId }) => problemId)));

  return (
    <>
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/admin/submissions">
        <Icon name="back" />
        Submissions
      </Link>
      <h1 className="mb-5">Judged again</h1>
      <Table
        query={query}
        page={page}
        name={["rejudge", "rejudges"]}
        empty="Nothing was judged again yet."
        columns={["Problem", "Which", "Progress", "New verdict", "Failed", "By", "Started"]}
        row={({ id, problemId, submissionId, status, language, total, done, changed, failed, actorId, createdAt }) => (
          <tr key={id}>
            <td className="admin-text">{problems?.[problemId] ? problemName(problems[problemId]) : `problem ${problemId.slice(-6)}`}</td>
            <td>
              {submissionId ? (
                <Link className="link" to={`/submissions/${submissionId}`}>
                  One submission
                </Link>
              ) : (
                [status ? VERDICT_NAMES[status] : "Any verdict", language && languageName(language)].filter(Boolean).join(", ")
              )}
            </td>
            <td>
              <progress className="progress progress-primary w-24" value={done} max={total} aria-label="Progress" /> {done} of {total}
            </td>
            <td>{changed}</td>
            <td>{failed}</td>
            <td>{nameOf(actorId)}</td>
            <td>
              <Time date={createdAt} />
            </td>
          </tr>
        )}
      />
    </>
  );
}

export default RejudgesPage;
