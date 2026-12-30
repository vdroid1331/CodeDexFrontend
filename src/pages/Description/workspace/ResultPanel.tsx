import { MAX_INPUT_LENGTH, type PairResult, type RunCase, type RunResult } from "codedex-shared/contracts";
import { ReactNode, useState } from "react";
import { Link } from "react-router";

import { VERDICT_NAMES } from "../../../constants/Verdicts";
import AIFeedback from "../../../components/AIFeedback";
import Ranking from "../../../components/Ranking";
import { TryNext } from "../../../components/SimilarProblems";
import { Block, Output, Verdict } from "../../../components/Verdict";
import type { LiveState } from "../../../hooks/useLiveResult";
import type { RunState } from "../../../hooks/useRun";
import type { SubmissionState } from "../../../hooks/useSubmission";
import { languageName } from "../../../utils/format";
import Tabs from "./Tabs";

export type ResultTab = "testcase" | "result";

/** Selects the user's own input instead of a sample test. */
export const CUSTOM = "custom";

type CasesProps = {
  samples: { input: string; output: string }[];
  selectedCase: number | typeof CUSTOM;
  onSelectCase: (selected: number | typeof CUSTOM) => void;
  customInput: string;
  onChangeCustomInput: (input: string) => void;
  /** Outputs are tables then */
  hasTables: boolean;
};

type ResultPanelProps = CasesProps & {
  /** False in contests and interviews */
  hasHelp: boolean;
  submission: SubmissionState;
  /** Shown instead of the submission, if there is one */
  run: RunState | null;
  /** Shown instead of both: what someone else in the room ran or submitted */
  shared: PairResult | null;
  tab: ResultTab;
  onChangeTab: (tab: ResultTab) => void;
};

function ResultPanel({ hasHelp, submission, run, shared, tab, onChangeTab, ...cases }: ResultPanelProps) {
  return (
    <section className="ws-panel" aria-label="Tests">
      <div className="ws-panel-header">
        <Tabs
          label="Tests"
          active={tab}
          onChange={onChangeTab}
          tabs={[
            { id: "testcase", name: "Testcase", icon: "testcase" },
            { id: "result", name: "Test Result", icon: "result" },
          ]}
        />
      </div>
      <div className="ws-scroll p-4" role="tabpanel">
        {tab === "testcase" ? (
          <Cases {...cases} />
        ) : shared ? (
          <>
            <p className="ws-muted mb-2 text-sm">
              {shared.username} {shared.kind === "run" ? "ran" : "submitted"} this
            </p>
            {shared.kind === "run" ? <RunOutput key={shared.result.runId} result={shared.result} hasTables={cases.hasTables} /> : <Verdict result={shared.result} />}
          </>
        ) : run ? (
          <Result state={run} render={(result) => <RunOutput key={result.runId} result={result} hasTables={cases.hasTables} />} />
        ) : (
          <Result
            state={submission}
            render={(result) => (
              <>
                <Verdict result={result} />
                {result.status === "AC" && <Ranking submissionId={result.submissionId} language={languageName(result.language)} />}
                {hasHelp && <AIFeedback key={result.submissionId} submissionId={result.submissionId} status={result.status} />}
                <Link className="link mt-3 inline-block text-sm" to={`/submissions/${result.submissionId}`}>
                  View this submission
                </Link>
                {hasHelp && result.status === "AC" && <TryNext problemId={result.problemId} />}
              </>
            )}
          />
        )}
      </div>
    </section>
  );
}

function Cases({ samples, selectedCase, onSelectCase, customInput, onChangeCustomInput, hasTables }: CasesProps) {
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        {samples.map((_, i) => (
          <button key={i} className="ws-case" aria-pressed={i === selectedCase} onClick={() => onSelectCase(i)}>
            Case {i + 1}
          </button>
        ))}
        <button className="ws-case" aria-pressed={selectedCase === CUSTOM} onClick={() => onSelectCase(CUSTOM)}>
          Your own
        </button>
      </div>
      {selectedCase === CUSTOM ? (
        <label>
          <span className="ws-label block">{hasTables ? "SQL that makes the tables" : "Input, written like in the samples"}</span>
          <textarea
            className="ws-block ws-input"
            spellCheck={false}
            maxLength={MAX_INPUT_LENGTH}
            value={customInput}
            onChange={(e) => onChangeCustomInput(e.target.value)}
          />
          <span className="ws-muted mt-2 block text-sm">Run uses this input while it is selected here.</span>
        </label>
      ) : (
        <>
          <Block name={hasTables ? "Tables" : "Input"} text={samples[selectedCase].input} />
          <Output hasTables={hasTables} name="Expected output" text={samples[selectedCase].output} />
        </>
      )}
    </>
  );
}

function Result<T>({ state, render }: { state: LiveState<T>; render: (result: T) => ReactNode }) {
  if (state.phase === "idle") return <p className="ws-muted">Run or submit your code to see the result here.</p>;
  if (state.phase === "error") {
    return (
      <p role="alert" className="ws-bad">
        {state.message}
      </p>
    );
  }
  if (state.phase === "judging") {
    return (
      <p role="status" className="flex items-center gap-3">
        <span className="ws-spinner" />
        {state.text}
      </p>
    );
  }
  return render(state.result);
}

function RunOutput({ result: { status, message, cases }, hasTables }: { result: RunResult; hasTables: boolean }) {
  const failed = cases.findIndex(({ verdict }) => verdict && verdict !== "AC");
  const [index, setIndex] = useState(Math.max(failed, 0));

  if (status !== "DONE") {
    return (
      <div role="status">
        <h2 className="ws-verdict ws-bad">{VERDICT_NAMES[status]}</h2>
        {message && <pre className="ws-block ws-bad mt-3">{message}</pre>}
      </div>
    );
  }

  const { input, output, expected, error, verdict, timeMs } = cases[index];
  return (
    <div role="status">
      <h2 className={`ws-verdict ${failed === -1 ? "ws-good" : "ws-bad"}`}>{describeRun(cases, failed)}</h2>
      <div className="my-3 flex flex-wrap items-center gap-2">
        {cases.map(({ verdict }, i) => (
          <button key={i} className="ws-case" aria-pressed={i === index} onClick={() => setIndex(i)}>
            {verdict && <span className={`ws-dot ${verdict === "AC" ? "ws-good" : "ws-bad"}`} title={VERDICT_NAMES[verdict]} />}
            {cases.length === 1 && expected === undefined ? "Your own" : `Case ${i + 1}`}
          </button>
        ))}
        <span className="ws-muted text-sm">{timeMs} ms</span>
      </div>
      <Block name={hasTables ? "Tables" : "Input"} text={input} />
      <Output hasTables={hasTables} name="Your output" text={output} tone={verdict === "WA" ? "bad" : undefined} />
      {expected !== undefined && <Output hasTables={hasTables} name="Expected output" text={expected} tone={verdict === "WA" ? "good" : undefined} />}
      {error && <Block name={verdict === "RE" || verdict === "MLE" ? "Error" : "Debug output (stderr)"} text={error} tone={verdict === "RE" ? "bad" : undefined} />}
    </div>
  );
}

function describeRun(cases: RunCase[], failed: number) {
  const verdict = cases[failed]?.verdict;
  if (verdict) return VERDICT_NAMES[verdict];
  return cases[0].expected === undefined ? "Finished" : "All samples passed";
}

export default ResultPanel;
