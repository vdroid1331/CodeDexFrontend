import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ListedProblem, MAX_LIST_PROBLEMS, type ProblemListDetails } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { deleteList, saveList } from "../../api/practice";
import { forgetLists, problemsQuery, wholeListQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Dialog from "../../components/Dialog";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import problemName from "../../utils/problemName";

type Item = ProblemListDetails["problems"][number];

function Editor({ list }: { list: ProblemListDetails }) {
  const [title, setTitle] = useState(list.title);
  const [description, setDescription] = useState(list.description);
  const [isPublic, setIsPublic] = useState(list.isPublic);
  const [items, setItems] = useState<Item[]>(list.problems);
  const [isDeleting, setIsDeleting] = useState(false);
  const { run, isBusy, error } = useAction();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const save = () =>
    run(async () => {
      await saveList(list.id, { title, description, isPublic, baseVersion: list.version, items: items.map(({ _id, section }) => ({ problemId: _id, ...(section?.trim() && { section }) })) });
      await forgetLists(queryClient);
      navigate(`/lists/${list.id}`);
    });
  const remove = () =>
    run(async () => {
      await deleteList(list.id);
      navigate("/lists?kind=mine");
      forgetLists(queryClient);
    });
  const move = (index: number, step: number) => {
    const next = [...items];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setItems(next);
  };
  const add = ({ _id, slug, title, difficulty }: ListedProblem) => setItems([...items, { _id, slug, title, difficulty, section: items[items.length - 1]?.section }]);

  return (
    <div className="flex flex-col gap-6">
      <section className="card-box flex flex-col gap-4" aria-label="About this list">
        <label className="flex flex-col gap-1">
          Title
          <input className="input input-bordered" maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          Description
          <textarea className="textarea textarea-bordered" rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" className="checkbox checkbox-sm" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          Everyone can see it
        </label>
      </section>

      <section>
        <h2>Problems</h2>
        <p className="ws-muted mb-3 text-sm">Give problems a section, such as "Week 1", to make a study plan.</p>
        {items.length === 0 ? (
          <Empty text="Add the first one below." />
        ) : (
          <ol className="row-list" aria-label="Problems in this list">
            {items.map(({ _id, title, section }, i) => (
              <li key={_id} className="flex flex-wrap items-center gap-2 px-4 py-2">
                <span className="min-w-40 flex-1">{title}</span>
                <input
                  className="input input-bordered input-sm w-40"
                  placeholder="Section"
                  aria-label={`Section of ${title}`}
                  maxLength={100}
                  value={section ?? ""}
                  onChange={(e) => setItems(items.map((item) => (item._id === _id ? { ...item, section: e.target.value } : item)))}
                />
                <span className="flex">
                  <button className="btn btn-ghost btn-sm px-2 disabled:!bg-transparent" aria-label={`Move ${title} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <Icon name="up" />
                  </button>
                  <button className="btn btn-ghost btn-sm px-2 disabled:!bg-transparent" aria-label={`Move ${title} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                    <Icon name="down" />
                  </button>
                  <button className="btn btn-ghost btn-sm px-2 disabled:!bg-transparent" aria-label={`Remove ${title}`} onClick={() => setItems(items.filter((item) => item._id !== _id))}>
                    <Icon name="remove" />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <AddProblems isFull={items.length >= MAX_LIST_PROBLEMS} added={new Set(items.map(({ _id }) => _id))} onAdd={add} />

      {error && (
        <p role="alert" className="ws-bad">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary btn-sm" disabled={isBusy || !title.trim()} onClick={save}>
          Save
        </button>
        <Link className="btn btn-sm" to={`/lists/${list.id}`}>
          Cancel
        </Link>
        <button className="btn btn-outline btn-error btn-sm ml-auto" onClick={() => setIsDeleting(true)}>
          Delete this list
        </button>
      </div>
      {isDeleting && (
        <Dialog title="Delete this list?" onClose={() => setIsDeleting(false)}>
          <p>The problems stay, but the list can't be brought back.</p>
          <div className="flex justify-end gap-2">
            <button className="btn btn-sm" onClick={() => setIsDeleting(false)}>
              Keep it
            </button>
            <button className="btn btn-error btn-sm" disabled={isBusy} onClick={remove}>
              Delete
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function AddProblems({ isFull, added, onAdd }: { isFull: boolean; added: Set<string>; onAdd: (problem: ListedProblem) => void }) {
  const user = useUser();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const query = { page, search: search.trim(), difficulty: "", kind: "", tag: "", company: "", progress: "", bookmarked: "" };
  const { data, error, refetch } = useQuery(problemsQuery(user?.id, query));
  return (
    <section>
      <h2 className="mb-3">Add problems</h2>
      <input
        type="search"
        className="input input-bordered input-sm mb-3 w-full"
        placeholder="Search by title"
        aria-label="Search for problems to add"
        maxLength={100}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      {isFull && <p className="ws-warn mb-3">A list can have at most {MAX_LIST_PROBLEMS} problems.</p>}
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading rows={3} />
      ) : data.problems.length === 0 ? (
        <Empty text="No problem has this in its title." />
      ) : (
        <ul className="row-list">
          {data.problems.map((problem) => (
            <li key={problem._id} className="flex items-center gap-3 px-4 py-2">
              <span className="flex-1">{problemName(problem)}</span>
              <DifficultyChip difficulty={problem.difficulty} />
              <button className="btn btn-sm w-20" aria-label={`Add ${problem.title}`} disabled={isFull || added.has(problem._id)} onClick={() => onAdd(problem)}>
                {added.has(problem._id) ? "Added" : "Add"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {data && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />}
    </section>
  );
}

function EditListPage() {
  useTitle("Edit list");
  const { id = "" } = useParams();
  // All of it, and once: a new version in the background must not replace what is being written
  const { data, error, refetch, isFetchedAfterMount } = useQuery({ ...wholeListQuery(useUser()?.id, id), refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false });
  return (
    <main className="page">
      <h1 className="mb-5">Edit list</h1>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data || !isFetchedAfterMount ? (
        <Loading rows={6} />
      ) : data.mayEdit ? (
        <Editor key={id} list={data} />
      ) : (
        <Empty text="Only its owner can change this list." />
      )}
    </main>
  );
}

export default EditListPage;
