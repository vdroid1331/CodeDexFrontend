import { useState } from "react";
import { Link } from "react-router";

import { Problem } from "../../../api";
import type { Contest } from "../../../api/contests";
import AccountMenu from "../../../components/AccountMenu";
import { ThemeButton } from "../../../components/Navbar";
import NotificationBell from "../../../components/NotificationBell";
import SiteBanner from "../../../components/SiteBanner";
import type { Run } from "../../../hooks/useRun";
import type { Solution } from "../../../hooks/useSolution";
import type { Submission } from "../../../hooks/useSubmission";
import ContestBar from "../ContestBar";
import CodePanel from "./CodePanel";
import Icon from "../../../components/Icon";
import ResultPanel, { CUSTOM, ResultTab } from "./ResultPanel";
import useEditorSettings from "../../../hooks/useEditorSettings";
import SplitPane from "./SplitPane";
import StatementPanel from "./StatementPanel";

type WorkspaceProps = {
  /** If the problem is solved in one */
  contest?: Contest;
  problem: Problem;
  solution: Solution;
  submission: Submission;
  run: Run;
  onUseClassic: () => void;
};

/** The problem page: statement on the left, editor and results on the right. */
function Workspace(props: WorkspaceProps) {
  const { contest, problem, solution, onUseClassic } = props;
  const { state, start: submit } = props.submission;
  const { state: runState, start: startRun } = props.run;
  const [settings, changeSettings] = useEditorSettings();
  const [resultTab, setResultTab] = useState<ResultTab>(state.phase === "idle" && runState.phase === "idle" ? "testcase" : "result");
  // Whether the result is that of a run or of a submission: the one that was started last
  const [isRun, setIsRun] = useState(state.phase === "idle");
  const [selectedCase, setSelectedCase] = useState<number | typeof CUSTOM>(problem.testCases?.length ? 0 : CUSTOM);
  const [customInput, setCustomInput] = useState(problem.testCases?.[0]?.input ?? "");
  const [isExpanded, setIsExpanded] = useState(false);

  const { language, code } = solution;
  const isBusy = state.phase === "judging" || runState.phase === "judging";
  const canSubmit = language !== undefined && code.trim() !== "" && !isBusy && !problem.isArchived;

  const showResult = (isRun: boolean) => {
    setIsRun(isRun);
    setResultTab("result");
    setIsExpanded(false); // or the result would be hidden
  };

  const onSubmit = () => {
    if (!canSubmit) return;
    showResult(false);
    submit({ problemId: problem._id, language, code });
  };

  const onRun = () => {
    if (!canSubmit) return;
    showResult(true);
    const input = selectedCase === CUSTOM ? customInput : undefined;
    startRun({ problemId: problem._id, language, code, input });
  };

  return (
    <div className="ws">
      <SiteBanner />
      <header className="ws-top">
        <nav className="flex items-center gap-1">
          <Link to="/" className="ws-logo">
            <Icon name="code" />
            CodeDex
          </Link>
          <Link to={contest ? `/contests/${contest.id}` : "/problems"} className="ws-link">
            <Icon name="back" />
            <span className="max-md:sr-only">{contest ? "Contest" : "Problems"}</span>
          </Link>
        </nav>
        <div className="flex gap-1">
          <button className="ws-submit ws-run" disabled={!canSubmit} onClick={onRun}>
            {runState.phase === "judging" ? <span className="ws-spinner" /> : <Icon name="run" />}
            {runState.phase === "judging" ? "Running…" : "Run"}
          </button>
          <button className="ws-submit" disabled={!canSubmit} onClick={onSubmit}>
            {state.phase === "judging" ? <span className="ws-spinner" /> : <Icon name="submit" />}
            {state.phase === "judging" ? "Judging…" : "Submit"}
          </button>
        </div>
        <div className="flex items-center gap-1 justify-self-end">
          <button className="ws-link" onClick={onUseClassic}>
            <span className="max-md:hidden">Classic view</span>
            <span className="md:hidden">Classic</span>
          </button>
          <ThemeButton />
          <NotificationBell />
          <AccountMenu className="ws-link" />
        </div>
      </header>

      {contest && <ContestBar contest={contest} problemId={problem._id} />}
      <main className="ws-main">
        <SplitPane
          direction="row"
          storageKey="codedex.split.main"
          initial={44}
          label="Width of the statement"
          only={isExpanded ? 1 : undefined}
        >
          <StatementPanel problem={problem} isContest={contest !== undefined} />
          <SplitPane
            direction="column"
            storageKey="codedex.split.code"
            initial={62}
            label="Height of the editor"
            only={isExpanded ? 0 : undefined}
          >
            <CodePanel
              problemId={problem._id}
              solution={solution}
              settings={settings}
              onChangeSettings={changeSettings}
              isExpanded={isExpanded}
              onToggleExpanded={() => setIsExpanded(!isExpanded)}
              onSubmit={onSubmit}
              onRun={onRun}
            />
            <ResultPanel
              samples={problem.testCases ?? []}
              selectedCase={selectedCase}
              onSelectCase={setSelectedCase}
              customInput={customInput}
              onChangeCustomInput={setCustomInput}
              submission={state}
              run={isRun ? runState : null}
              tab={resultTab}
              onChangeTab={setResultTab}
            />
          </SplitPane>
        </SplitPane>
      </main>
    </div>
  );
}

export default Workspace;
