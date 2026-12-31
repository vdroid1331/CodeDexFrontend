import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListKind, ProblemListSummary } from "codedex-shared/contracts";
import { useState } from "react";
import { useNavigate } from "react-router";

import { createList } from "../../api/practice";
import { forgetLists, listsQuery, plansQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Dialog from "../../components/Dialog";
import Pagination from "../../components/Pagination";
import { Carousel, FeaturedCard, PlanCard } from "../../components/PlanCards";
import { Empty, Failure, Loading } from "../../components/States";
import { COMPANIES, GROUPS, inGroup, pickFeatured } from "../../constants/plans";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";

const KINDS: { value: ListKind; name: string; empty: string }[] = [
  { value: "curated", name: "Study plans", empty: "Nothing is recommended right now." },
  { value: "recent", name: "Asked recently", empty: "There are no recent plans here yet." },
  { value: "public", name: "From others", empty: "Nobody has shared a list yet." },
  { value: "mine", name: "Yours", empty: "You have no lists yet." },
];

function ListsPage() {
  useTitle("Lists");
  const user = useUser();
  const userId = user === null ? null : user?.id;
  const { page, get, oneOf, set } = useFilters();
  const [isCreating, setIsCreating] = useState(false);
  const kinds = KINDS.filter(({ value }) => value !== "mine" || user);
  const { value: kind, name, empty } = kinds.find(({ value }) => value === oneOf("kind", kinds.map(({ value }) => value))) ?? kinds[0];
  const search = get("search").slice(0, 100);
  const { data, error, isPlaceholderData, refetch } = useQuery(kind === "curated" && !search ? plansQuery(userId, page) : listsQuery(userId, { kind, page, search }));

  return (
    <main className="page">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1>{kind === "curated" || kind === "recent" ? name : "Lists"}</h1>
        {user && (
          <button className="btn btn-primary btn-sm" onClick={() => setIsCreating(true)}>
            New list
          </button>
        )}
      </div>
      {kind === "recent" && <p className="ws-muted mb-4">What companies asked in the last six months, and which topics that was about.</p>}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="join max-w-full overflow-x-auto" role="group" aria-label="Which lists">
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
            kind === "curated" && !search ? (
              <Plans plans={data.lists} />
            ) : (
              <Cards lists={data.lists} isOwn={kind === "mine"} />
            )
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

/** The best known ones first, then all of them by group. */
function Plans({ plans }: { plans: ProblemListSummary[] }) {
  const featured = pickFeatured(plans);
  const groups = [...GROUPS, undefined].map((group) => ({ name: group ?? "More plans", plans: inGroup(plans, group) }));
  return (
    <div className="mt-6 flex flex-col gap-9">
      {featured.length > 0 && <Featured title="Featured" plans={featured} />}
      {groups.map(
        ({ name, plans }) =>
          plans.length > 0 &&
          (name === COMPANIES ? (
            <Featured key={name} title={name} plans={plans} />
          ) : (
            <section key={name} aria-label={name}>
              <h2 className="mb-3">{name}</h2>
              <Cards lists={plans} />
            </section>
          )),
      )}
    </div>
  );
}

const Featured = ({ title, plans }: { title: string; plans: ProblemListSummary[] }) => (
  <Carousel title={title}>
    {plans.map((plan) => (
      <FeaturedCard key={plan.id} list={plan} />
    ))}
  </Carousel>
);

function Cards({ lists, isOwn }: { lists: ProblemListSummary[]; isOwn?: boolean }) {
  const noteOf = ({ isHidden, isPublic, ownerName }: ProblemListSummary) => (isOwn ? (isHidden ? "Hidden by a moderator" : isPublic ? "Public" : "Private") : ownerName && `by ${ownerName}`);
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {lists.map((list) => (
        <li key={list.id} className="min-w-0">
          <PlanCard list={list} note={noteOf(list)} />
        </li>
      ))}
    </ul>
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
