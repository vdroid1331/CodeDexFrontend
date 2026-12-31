import { useQueryClient } from "@tanstack/react-query";
import type { AdminProblem } from "codedex-shared/contracts";
import { useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router";

import { problemKey, saveProblem, useAdminProblem } from "../../../api/admin";
import { useUser } from "../../../api/session";
import Icon from "../../../components/Icon";
import { Failure, Loading } from "../../../components/States";
import useAction from "../../../hooks/useAction";
import useTitle from "../../../hooks/useTitle";
import Tabs from "../../Description/workspace/Tabs";
import { ErrorText } from "../parts";
import CodeTab from "./CodeTab";
import HistoryTab from "./HistoryTab";
import PublishTab from "./PublishTab";
import QuestionTab from "./QuestionTab";
import StatementTab from "./StatementTab";
import StatusChip from "./StatusChip";
import TestsTab, { type Update } from "./TestsTab";
import useDraft from "./useDraft";

const TABS = [
  { id: "statement", name: "Statement", icon: "description" },
  { id: "code", name: "Code", icon: "code" },
  { id: "tests", name: "Tests", icon: "testcase" },
  { id: "answer", name: "Answer", icon: "question" },
  { id: "publish", name: "Checks and publishing", icon: "submit" },
  { id: "history", name: "History", icon: "history" },
] as const;
const OF_CODE = ["code", "tests"];

function Editor({ problem }: { problem: AdminProblem }) {
  const { id, status, version, publishedVersion } = problem;
  const user = useUser();
  const queryClient = useQueryClient();
  const draft = useDraft(problem);
  const { run, isBusy, error } = useAction();
  const [searchParams, setSearchParams] = useSearchParams();
  // Questions have an answer instead of code and tests
  const takesCode = problem.content.kind === "code";
  const tabs = TABS.filter(({ id }) => (takesCode ? id !== "answer" : !OF_CODE.includes(id)));
  const tab = tabs.find(({ id }) => id === searchParams.get("tab"))?.id ?? "statement";

  const update: Update = async (action) => {
    const key = problemKey(user?.id, id);
    await queryClient.cancelQueries({ queryKey: key }); // its answer would be older
    try {
      queryClient.setQueryData(key, await action(version));
    } catch (error) {
      queryClient.invalidateQueries({ queryKey: key }); // maybe somebody else changed it
      throw error;
    }
    queryClient.invalidateQueries({ queryKey: ["admin", user?.id, "problems"] });
    queryClient.invalidateQueries({ queryKey: ["problem"] }); // the page for users
  };
  const save = () =>
    run(async () => {
      await update((version) => saveProblem(id, version, draft.content));
      draft.discard();
    });

  // Ctrl+S or Cmd+S, as in other editors
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "s" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      if (draft.isChanged && !draft.isOutdated) save();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  const isEditing = tab === "statement" || tab === "code" || tab === "answer";
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1>{draft.content.title || "Untitled"}</h1>
        <StatusChip status={status} />
        <span className="ws-muted text-sm">Version {version}</span>
        {publishedVersion !== undefined && status !== "reserved" && (
          <Link className="link text-sm" to={`/problems/${id}`}>
            See it as a user
          </Link>
        )}
      </div>
      <div className="sticky top-0 z-10 mb-5 flex flex-wrap items-center gap-2 border-b border-base-300 bg-[var(--page)] py-2">
        <Tabs label="Parts of the problem" tabs={tabs} active={tab} onChange={(tab) => setSearchParams({ tab }, { replace: true })} />
        <div className="ml-auto flex items-center gap-2">
          {draft.isChanged && (
            <>
              <span className="ws-warn text-sm">Not saved yet</span>
              <button className="btn btn-sm" disabled={isBusy} onClick={draft.discard}>
                Discard
              </button>
            </>
          )}
          <button className="btn btn-primary btn-sm" disabled={!draft.isChanged || draft.isOutdated || isBusy} onClick={save}>
            Save
          </button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      {draft.isOutdated && (
        <div role="alert" className="ws-notice mb-4 rounded-lg">
          <span>Somebody saved this problem while you were editing it.</span>
          <button onClick={draft.discard}>Use theirs</button>
          <button onClick={draft.keepMine}>Keep mine, and save it over theirs</button>
        </div>
      )}
      {draft.isChanged && !isEditing && <p className="card-box mb-4">Your unsaved changes are not in here yet. Save them first if they should be.</p>}
      <div role="tabpanel">
        {tab === "statement" && <StatementTab draft={draft} />}
        {tab === "code" && <CodeTab problemId={id} draft={draft} />}
        {tab === "answer" && <QuestionTab problem={problem} draft={draft} />}
        {tab === "tests" && <TestsTab problem={problem} update={update} />}
        {tab === "publish" && <PublishTab problem={problem} update={update} />}
        {tab === "history" && <HistoryTab problem={problem} update={update} />}
      </div>
    </>
  );
}

function ProblemEditorPage() {
  const { id = "" } = useParams();
  const { data, error, refetch } = useAdminProblem(id);
  useTitle(data ? `Edit ${data.content.title}` : "Problem");
  return (
    <>
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/admin/problems">
        <Icon name="back" />
        Problems
      </Link>
      {data ? <Editor key={id} problem={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={8} />}
    </>
  );
}

export default ProblemEditorPage;
