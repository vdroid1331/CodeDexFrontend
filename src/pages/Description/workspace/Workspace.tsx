import "./workspace.css";

import type { SubmissionResult } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { Problem } from "../../../api";
import type { Attempt } from "../../../hooks/useAttempts";
import type { Solution } from "../../../hooks/useSolution";
import type { Submission, SubmissionState } from "../../../hooks/useSubmission";
import CodePanel from "./CodePanel";
import Icon from "./Icon";
import ResultPanel, { ResultTab } from "./ResultPanel";
import useEditorSettings, { THEMES } from "./settings";
import SplitPane from "./SplitPane";
import StatementPanel from "./StatementPanel";

type WorkspaceProps = {
  problem: Problem;
  solution: Solution;
  submission: Submission;
  attempts: Attempt[];
  onUseClassic: () => void;
};

/** The problem page: statement on the left, editor and results on the right. */
function Workspace(props: WorkspaceProps) {
  const { problem, solution, attempts, onUseClassic } = props;
  const { state, submit } = props.submission;
  const [settings, changeSettings] = useEditorSettings();
  const [resultTab, setResultTab] = useState<ResultTab>(state.phase === "idle" ? "testcase" : "result");
  const [isExpanded, setIsExpanded] = useState(false);
  // An earlier attempt the user opened, until the next submission
  const [opened, setOpened] = useState<SubmissionResult | null>(null);

  const { language, code } = solution;
  const canSubmit = language !== undefined && code.trim() !== "" && state.phase !== "judging";

  const onSubmit = () => {
    if (!canSubmit) return;
    setOpened(null);
    setResultTab("result");
    setIsExpanded(false); // or the result would be hidden
    submit(problem._id, language, code);
  };

  const shown: SubmissionState = opened ? { phase: "done", result: opened } : state;

  return (
    <div className="ws" data-page={THEMES.find(({ value }) => value === settings.theme)?.page}>
      <header className="ws-top">
        <nav className="flex items-center gap-1">
          <Link to="/" className="ws-logo">
            <Icon name="code" />
            CodeDex
          </Link>
          <Link to="/problems" className="ws-link">
            <Icon name="back" />
            Problems
          </Link>
        </nav>
        <button className="ws-submit" disabled={!canSubmit} onClick={onSubmit}>
          {state.phase === "judging" ? <span className="ws-spinner" /> : <Icon name="submit" />}
          {state.phase === "judging" ? "Judging…" : "Submit"}
        </button>
        <button className="ws-link justify-self-end" onClick={onUseClassic}>
          Classic view
        </button>
      </header>

      <main className="ws-main">
        <SplitPane
          direction="row"
          storageKey="codedex.split.main"
          initial={44}
          label="Width of the statement"
          only={isExpanded ? 1 : undefined}
        >
          <StatementPanel
            problem={problem}
            attempts={attempts}
            onOpenAttempt={({ result }) => {
              setOpened(result);
              setResultTab("result");
            }}
          />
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
            />
            <ResultPanel problem={problem} state={shown} tab={resultTab} onChangeTab={setResultTab} />
          </SplitPane>
        </SplitPane>
      </main>
    </div>
  );
}

export default Workspace;
