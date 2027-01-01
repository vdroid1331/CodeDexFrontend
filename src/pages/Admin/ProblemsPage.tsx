import { useQuery } from "@tanstack/react-query";
import { PROBLEM_KINDS, PROBLEM_STATUSES, type ProblemKind } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { createProblem, useAdminProblems, useNames } from "../../api/admin";
import { allowanceQuery } from "../../api/ai";
import { useUser } from "../../api/session";
import Dialog from "../../components/Dialog";
import DifficultyChip from "../../components/DifficultyChip";
import { DIFFICULTIES } from "../../constants/Difficulties";
import { KINDS } from "../../constants/kinds";
import useFilters from "../../hooks/useFilters";
import useForm from "../../hooks/useForm";
import useTitle from "../../hooks/useTitle";
import DraftDialog from "./DraftDialog";
import ImportQuestionsDialog from "./ImportQuestionsDialog";
import { ErrorText, FilterSelect, FilterText, Table, Time } from "./parts";
import StatusChip, { STATUS_NAMES } from "./problem/StatusChip";
import { can } from "./sections";
import problemName from "../../utils/problemName";

function NewProblem({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { submit, isSending, error } = useForm(async ({ title, kind }) => {
    const { id } = await createProblem(title, { kind: kind as ProblemKind });
    navigate(`/admin/problems/${id}`);
  });
  return (
    <Dialog title="New problem" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Title</span>
          <input className="input input-bordered" name="title" required maxLength={200} autoFocus />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Users answer with</span>
          <select className="select select-bordered" name="kind">
            <option value="code">Code, which the judge runs</option>
            <option value="choice">Options or a number</option>
            <option value="written">A text or a system design, which they compare with a model answer</option>
            <option value="page">A page, which their browser tests</option>
          </select>
        </label>
        <p className="ws-muted text-sm">It starts as a draft that only you and the admins can see.</p>
        <ErrorText>{error}</ErrorText>
        <button className="btn btn-primary btn-sm self-end" disabled={isSending}>
          Create the draft
        </button>
      </form>
    </Dialog>
  );
}

const FILTERS = [...PROBLEM_STATUSES, "changed"] as const;

function ProblemsPage() {
  useTitle("Problems");
  const user = useUser();
  const { page, get, oneOf, set } = useFilters();
  const [creating, setCreating] = useState<"empty" | "draft" | "file" | null>(null);
  const { data: allowance } = useQuery(allowanceQuery(user?.id));
  const status = oneOf("status", FILTERS);
  const difficulty = oneOf("difficulty", DIFFICULTIES.map(({ value }) => value));
  const kind = oneOf("kind", PROBLEM_KINDS);
  const seesAll = can(user, "problem:update:any");
  const own = get("own") === "true" ? "true" : "";
  const query = useAdminProblems({ page, search: get("search"), status, difficulty, kind, own });
  const nameOf = useNames(query.data?.items.flatMap(({ authorId }) => authorId ?? []) ?? []);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h1>{seesAll ? "Problems" : "Your problems"}</h1>
        {can(user, "problem:create") && (
          <div className="flex flex-wrap gap-2">
            {allowance?.isOn && (
              <button className="btn btn-sm" onClick={() => setCreating("draft")}>
                Draft with AI
              </button>
            )}
            <button className="btn btn-sm" onClick={() => setCreating("file")}>
              Upload questions
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setCreating("empty")}>
              New problem
            </button>
          </div>
        )}
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="search">
        <FilterText label="Search by title or number" value={get("search")} onSearch={(search) => set({ search })} />
        <FilterSelect
          label="Status"
          any="Any status"
          value={status}
          options={FILTERS.map((value) => ({ value, name: value === "changed" ? "With unpublished changes" : STATUS_NAMES[value] }))}
          onChange={(status) => set({ status })}
        />
        <FilterSelect label="Difficulty" any="Any difficulty" value={difficulty} options={DIFFICULTIES} onChange={(difficulty) => set({ difficulty })} />
        <FilterSelect label="Kind" any="Any kind" value={kind} options={KINDS} onChange={(kind) => set({ kind })} />
        {seesAll && (
          <label className="ws-check">
            <input type="checkbox" checked={Boolean(own)} onChange={(e) => set({ own: e.target.checked ? "true" : "" })} />
            Only mine
          </label>
        )}
      </div>
      <Table
        query={query}
        page={page}
        name={["problem", "problems"]}
        empty="No problem matches these filters."
        columns={["Title", "Status", "Difficulty", "Author", "Changed"]}
        row={({ id, number, title, kind, status, difficulty, authorId, updatedAt, hasChanges }) => (
          <tr key={id}>
            <td className="admin-text">
              <Link className="font-medium hover:underline" to={`/admin/problems/${id}`}>
                {problemName({ number, title })}
              </Link>{" "}
              {kind && kind !== "code" && <span className="ws-chip">{KINDS.find(({ value }) => value === kind)?.chip}</span>}
            </td>
            <td>
              <StatusChip status={status} /> {hasChanges && <span className="ws-chip ws-medium">Unpublished changes</span>}
            </td>
            <td>
              <DifficultyChip difficulty={difficulty} />
            </td>
            <td>{authorId ? nameOf(authorId) : <span className="ws-muted">a script</span>}</td>
            <td>{updatedAt ? <Time date={updatedAt} /> : "–"}</td>
          </tr>
        )}
      />
      {creating === "empty" && <NewProblem onClose={() => setCreating(null)} />}
      {creating === "file" && <ImportQuestionsDialog onClose={() => setCreating(null)} />}
      {creating === "draft" && <DraftDialog onClose={() => setCreating(null)} />}
    </>
  );
}

export default ProblemsPage;
