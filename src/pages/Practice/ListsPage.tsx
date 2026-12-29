import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListKind, ProblemListSummary } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { createList } from "../../api/practice";
import { forgetLists, listsQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Dialog from "../../components/Dialog";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { plural } from "../../utils/format";

const KINDS: { value: ListKind; name: string; empty: string }[] = [
  { value: "curated", name: "Recommended", empty: "Nothing is recommended right now." },
  { value: "public", name: "From others", empty: "Nobody has shared a list yet." },
  { value: "mine", name: "Yours", empty: "You have no lists yet." },
];

function ListsPage() {
  useTitle("Lists");
  const user = useUser();
  const { page, get, oneOf, set } = useFilters();
  const [isCreating, setIsCreating] = useState(false);
  const kinds = KINDS.filter(({ value }) => value !== "mine" || user);
  const { value: kind, empty } = kinds.find(({ value }) => value === oneOf("kind", kinds.map(({ value }) => value))) ?? kinds[0];
  const search = get("search").slice(0, 100);
  const { data, error, isPlaceholderData, refetch } = useQuery(listsQuery(user === null ? null : user?.id, { kind, page, search }));

  return (
    <main className="page">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1>Lists and study plans</h1>
        {user && (
          <button className="btn btn-primary btn-sm" onClick={() => setIsCreating(true)}>
            New list
          </button>
        )}
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="join" role="group" aria-label="Which lists">
          {kinds.map(({ value, name }) => (
            <button key={value} className={`btn join-item btn-sm ${value === kind ? "btn-active" : ""}`} aria-pressed={value === kind} onClick={() => set({ kind: value === "curated" ? "" : value, search: "" })}>
              {name}
            </button>
          ))}
        </div>
        <form
          className="flex-1"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            set({ search: String(new FormData(event.currentTarget).get("search")).trim() });
          }}
        >
          <input key={search} name="search" type="search" className="input input-bordered input-sm w-full min-w-40" placeholder="Search by title, then Enter" aria-label="Search by title" defaultValue={search} maxLength={100} />
        </form>
      </div>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.lists.length > 0 ? (
            <ul className="row-list">
              {data.lists.map((list) => (
                <Row key={list.id} list={list} isOwn={kind === "mine"} />
              ))}
            </ul>
          ) : (
            <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : search ? "No list has this in its title." : empty} />
          )}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
      {isCreating && <CreateDialog onClose={() => setIsCreating(false)} />}
    </main>
  );
}

function Row({ list: { id, title, description, count, ownerName, isPublic, isHidden }, isOwn }: { list: ProblemListSummary; isOwn: boolean }) {
  return (
    <li>
      <Link className="row-link" to={`/lists/${id}`}>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{title}</span>
          {description && <span className="ws-muted block truncate text-sm">{description}</span>}
        </span>
        <span className="ws-muted flex-none text-right text-sm">
          {plural(count, "problem")}
          <span className="block">{isOwn ? (isHidden ? "Hidden by a moderator" : isPublic ? "Public" : "Private") : ownerName && `by ${ownerName}`}</span>
        </span>
      </Link>
    </li>
  );
}

function CreateDialog({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState("");
  const { run, isBusy, error } = useAction();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const create = () =>
    run(async () => {
      const { id } = await createList({ title });
      forgetLists(queryClient);
      navigate(`/lists/${id}/edit`);
    });
  return (
    <Dialog title="New list" onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <label className="flex flex-col gap-1">
          Title
          <input className="input input-bordered" autoFocus required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        {error && (
          <p role="alert" className="ws-bad text-sm">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary btn-sm" disabled={isBusy || !title.trim()}>
            Create
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export default ListsPage;
