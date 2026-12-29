import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { createContest, useAdminContests } from "../../../api/admin";
import Dialog from "../../../components/Dialog";
import useFilters from "../../../hooks/useFilters";
import useForm from "../../../hooks/useForm";
import useTitle from "../../../hooks/useTitle";
import { formatMinutes, fullTime } from "../../../utils/format";
import PhaseChip from "../../Contests/PhaseChip";
import { ErrorText, Table } from "../parts";

function NewContest({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { submit, isSending, error } = useForm(async ({ title }) => {
    const { id } = await createContest(title);
    navigate(`/admin/contests/${id}`);
  });
  return (
    <Dialog title="New contest" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={submit}>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Title</span>
          <input className="input input-bordered" name="title" required maxLength={100} autoFocus />
        </label>
        <p className="ws-muted text-sm">It starts as a draft that only admins can see.</p>
        <ErrorText>{error}</ErrorText>
        <button className="btn btn-primary btn-sm self-end" disabled={isSending}>
          Create the draft
        </button>
      </form>
    </Dialog>
  );
}

function ContestsPage() {
  useTitle("Contests");
  const { page } = useFilters();
  const query = useAdminContests(page);
  const [isCreating, setIsCreating] = useState(false);
  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1>Contests</h1>
        <button className="btn btn-primary btn-sm" onClick={() => setIsCreating(true)}>
          New contest
        </button>
      </div>
      <Table
        query={query}
        page={page}
        name={["contest", "contests"]}
        empty="There is no contest yet."
        columns={["Title", "State", "Start", "Length", "Problems", "Participants"]}
        row={({ id, title, isPublished, phase, startsAt, durationMinutes, problemCount, participantCount }) => (
          <tr key={id}>
            <td className="admin-text">
              <Link className="font-medium hover:underline" to={`/admin/contests/${id}`}>
                {title}
              </Link>
            </td>
            <td>{isPublished ? <PhaseChip phase={phase} /> : <span className="ws-chip">Draft</span>}</td>
            <td>{fullTime(startsAt)}</td>
            <td>{formatMinutes(durationMinutes)}</td>
            <td>{problemCount}</td>
            <td>{participantCount}</td>
          </tr>
        )}
      />
      {isCreating && <NewContest onClose={() => setIsCreating(false)} />}
    </>
  );
}

export default ContestsPage;
