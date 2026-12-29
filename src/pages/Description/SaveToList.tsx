import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { createList, setInList } from "../../api/practice";
import { forgetLists, listsQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Dialog from "../../components/Dialog";
import Pagination from "../../components/Pagination";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";

/** Puts a problem into the user's lists, or takes it out. */
function SaveToList({ problemId, onClose }: { problemId: string; onClose: () => void }) {
  const user = useUser();
  const [page, setPage] = useState(1);
  const [title, setTitle] = useState("");
  const { data, error, refetch } = useQuery(listsQuery(user?.id, { kind: "mine", page, limit: 8, problemId }));
  const queryClient = useQueryClient();
  const action = useAction();

  const run = (change: () => Promise<unknown>) =>
    action.run(async () => {
      await change();
      await forgetLists(queryClient);
    });
  const create = async () => {
    const isDone = await run(async () => {
      const { id } = await createList({ title });
      await setInList(id, problemId, true);
    });
    if (isDone) setTitle("");
  };

  return (
    <Dialog title="Add to a list" onClose={onClose}>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading rows={3} />
      ) : (
        data.lists.length > 0 && (
          <ul className="flex flex-col gap-1">
            {data.lists.map(({ id, title, hasProblem }) => (
              <li key={id} className="flex items-center gap-3">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-1">
                  <input type="checkbox" className="checkbox checkbox-sm" checked={hasProblem} disabled={action.isBusy} onChange={(e) => run(() => setInList(id, problemId, e.target.checked))} />
                  <span className="truncate">{title}</span>
                </label>
                <Link className="link text-sm" to={`/lists/${id}`} aria-label={`Open ${title}`}>
                  Open
                </Link>
              </li>
            ))}
          </ul>
        )
      )}
      {data && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <input className="input input-bordered input-sm min-w-0 flex-1" placeholder="Name of a new list" aria-label="Name of a new list" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
        <button className="btn btn-sm" disabled={!title.trim() || action.isBusy}>
          Create
        </button>
      </form>
      {action.error && (
        <p role="alert" className="ws-bad text-sm">
          {action.error}
        </p>
      )}
      <button className="btn btn-sm self-end" onClick={onClose}>
        Done
      </button>
    </Dialog>
  );
}

export default SaveToList;
