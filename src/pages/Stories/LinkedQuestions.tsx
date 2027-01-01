import { useQuery } from "@tanstack/react-query";
import { MAX_STORY_QUESTIONS } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { fetchTitles } from "../../api";
import { problemsQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import problemName from "../../utils/problemName";

/** Which questions a story answers. */
function LinkedQuestions({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const [isAdding, setIsAdding] = useState(false);
  const { data: titles } = useQuery({ queryKey: ["problems", "titles", ids.join()], queryFn: () => fetchTitles(ids), placeholderData: (previous) => previous });
  return (
    <section aria-label="Questions it answers">
      <h2>Questions it answers</h2>
      <p className="ws-muted mb-3 text-sm">It is offered to you there. One story often fits several questions.</p>
      {ids.length === 0 ? (
        <Empty text="None yet." />
      ) : (
        <ul className="row-list">
          {ids.map((id) => {
            const problem = titles?.[id];
            const name = problem ? problemName(problem) : titles ? "A question that is no longer here" : "…";
            return (
              <li key={id} className="flex items-center gap-2 px-4 py-2">
                <span className="min-w-0 flex-1">
                  {problem ? (
                    <Link className="link" to={`/problems/${problem.slug ?? id}`}>
                      {name}
                    </Link>
                  ) : (
                    name
                  )}
                </span>
                <button className="btn btn-ghost btn-sm px-2" aria-label={`Remove ${name}`} onClick={() => onChange(ids.filter((other) => other !== id))}>
                  <Icon name="remove" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {isAdding ? (
        <Picker ids={ids} onAdd={(id) => onChange([...ids, id])} />
      ) : (
        <button className="btn btn-sm mt-3" onClick={() => setIsAdding(true)}>
          Add questions
        </button>
      )}
    </section>
  );
}

function Picker({ ids, onAdd }: { ids: string[]; onAdd: (id: string) => void }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = { page, search: search.trim(), difficulty: "", kind: "", tag: "Behavioral", company: "", progress: "", bookmarked: "" };
  const { data, error, refetch } = useQuery(problemsQuery(useUser()?.id, query));
  return (
    <div className="mt-4">
      <input
        className="input input-bordered input-sm mb-3 w-full"
        type="search"
        placeholder="Search questions about behavior"
        aria-label="Search questions"
        maxLength={100}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      {ids.length >= MAX_STORY_QUESTIONS && <p className="ws-warn mb-3">A story can have at most {MAX_STORY_QUESTIONS} questions.</p>}
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading rows={3} />
      ) : data.problems.length === 0 ? (
        <Empty text="No question has this in its title." />
      ) : (
        <ul className="row-list">
          {data.problems.map((problem) => (
            <li key={problem._id} className="flex items-center gap-3 px-4 py-2">
              <span className="flex-1">{problemName(problem)}</span>
              <button className="btn btn-sm w-20" aria-label={`Add ${problem.title}`} disabled={ids.length >= MAX_STORY_QUESTIONS || ids.includes(problem._id)} onClick={() => onAdd(problem._id)}>
                {ids.includes(problem._id) ? "Added" : "Add"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {data && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />}
    </div>
  );
}

export default LinkedQuestions;
