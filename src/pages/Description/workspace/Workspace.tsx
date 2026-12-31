import { isTableLanguage } from "codedex-shared/contracts";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { Problem } from "../../../api";
import AccountMenu from "../../../components/AccountMenu";
import { ThemeButton } from "../../../components/Navbar";
import NotificationBell from "../../../components/NotificationBell";
import SiteBanner from "../../../components/SiteBanner";
import type { Pair } from "../../../hooks/usePairRoom";
import type { Run } from "../../../hooks/useRun";
import type { Solution } from "../../../hooks/useSolution";
import type { Submission } from "../../../hooks/useSubmission";
import type { During } from "../during";
import ProblemNavigation from "../list/ProblemNavigation";
import CodePanel from "./CodePanel";
import Icon from "../../../components/Icon";
import ResultPanel, { CUSTOM, ResultTab } from "./ResultPanel";
import useEditorSettings from "../../../hooks/useEditorSettings";
import SplitPane from "./SplitPane";
import StatementPanel from "./StatementPanel";

type WorkspaceProps = {
  /** If the problem is solved in a contest or something else */
  during?: During;
  /** If the code belongs to a room */
  pair?: Pair;
  problem: Problem;
  solution: Solution;
  submission: Submission;
  run: Run;
  /** Missing in a room, because the classic editor can't share code */
  onUseClassic?: () => void;
  /** Missing if rooms make no sense here */
  onPair?: () => void;
};

/** The problem page: statement on the left, editor and results on the right. */
function Workspace(props: WorkspaceProps) {
  const { during, pair, problem, solution, onUseClassic, onPair } = props;
  const { state, start: submit } = props.submission;
  const { state: runState, start: startRun } = props.run;
  const [settings, changeSettings] = useEditorSettings();
  const [resultTab, setResultTab] = useState<ResultTab>(state.phase === "idle" && runState.phase === "idle" ? "testcase" : "result");
  // Whether the result is that of a run or of a submission: the one that was started last
  const [isRun, setIsRun] = useState(state.phase === "idle");
  const [selectedCase, setSelectedCase] = useState<number | typeof CUSTOM>(problem.testCases?.length ? 0 : CUSTOM);
  const [customInput, setCustomInput] = useState(problem.testCases?.[0]?.input ?? "");
  const [isExpanded, setIsExpanded] = useState(false);
  const [hidesShared, setHidesShared] = useState(false);

  // Someone else in the room has a result
  const shared = pair?.shared ?? null;
  useEffect(() => {
    if (!shared) return;
    setHidesShared(false);
    setResultTab("result");
    setIsExpanded(false);
  }, [shared]);

  const { language, code } = solution;
  const isBusy = state.phase === "judging" || runState.phase === "judging";
  const canSubmit = language !== undefined && code.trim() !== "" && !isBusy && !problem.isArchived;

  const showResult = (isRun: boolean) => {
    setIsRun(isRun);
    setHidesShared(true);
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
          {during ? (
            <Link to={during.back.to} className="ws-link">
              <Icon name="back" />
              <span className="max-md:sr-only">{during.back.name}</span>
            </Link>
          ) : (
            <ProblemNavigation problem={problem} />
          )}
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
          {onPair && (
            <button className="ws-link" onClick={onPair} title="Solve this together with others, in one editor" aria-label="Code together">
              <Icon name="people" />
              <span className="max-lg:hidden">Code together</span>
            </button>
          )}
          {onUseClassic && (
            <button className="ws-link" onClick={onUseClassic}>
              <span className="max-md:hidden">Classic view</span>
              <span className="md:hidden">Classic</span>
            </button>
          )}
          {/* Phones have no room for it. All other pages have one */}
          <span className="max-md:hidden">
            <ThemeButton />
          </span>
          <NotificationBell />
          <AccountMenu className="ws-link" />
        </div>
      </header>

      {during?.bar}
      <main className="ws-main">
        <SplitPane
          direction="row"
          storageKey="codedex.split.main"
          initial={44}
          label="Width of the statement"
          only={isExpanded ? 1 : undefined}
        >
          <StatementPanel problem={problem} solution={solution} hasHelp={during?.hasHelp ?? true} interviewId={during?.ids.interviewId} />
          <SplitPane
            direction="column"
            storageKey="codedex.split.code"
            initial={62}
            label="Height of the editor"
            only={isExpanded ? 0 : undefined}
          >
            <CodePanel
              pair={pair}
              solution={solution}
              settings={settings}
              onChangeSettings={changeSettings}
              isExpanded={isExpanded}
              onToggleExpanded={() => setIsExpanded(!isExpanded)}
              onSubmit={onSubmit}
              onRun={onRun}
            />
            <ResultPanel
              hasHelp={during?.hasHelp ?? true}
              samples={problem.testCases ?? []}
              selectedCase={selectedCase}
              onSelectCase={setSelectedCase}
              customInput={customInput}
              onChangeCustomInput={setCustomInput}
              submission={state}
              run={isRun ? runState : null}
              shared={hidesShared ? null : shared}
              hasTables={isTableLanguage(language)}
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
