import { MAX_INPUT_LENGTH, type RunCase, type RunResult, type SubmissionResult } from "codedex-shared/contracts";
import { ReactNode, useState } from "react";

import { VERDICT_NAMES } from "../../../constants/Verdicts";
import type { LiveState } from "../../../hooks/useLiveResult";
import type { RunState } from "../../../hooks/useRun";
import type { SubmissionState } from "../../../hooks/useSubmission";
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
};

type ResultPanelProps = CasesProps & {
  submission: SubmissionState;
  /** Shown instead of the submission, if there is one */
  run: RunState | null;
  tab: ResultTab;
  onChangeTab: (tab: ResultTab) => void;
};

function ResultPanel({ submission, run, tab, onChangeTab, ...cases }: ResultPanelProps) {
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
        ) : run ? (
          <Result state={run} render={(result) => <RunOutput key={result.runId} result={result} />} />
        ) : (
          <Result state={submission} render={(result) => <Verdict result={result} />} />
        )}
      </div>
    </section>
  );
}

function Cases({ samples, selectedCase, onSelectCase, customInput, onChangeCustomInput }: CasesProps) {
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
          <span className="ws-label block">Input, written like in the samples</span>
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
          <Block name="Input" text={samples[selectedCase].input} />
          <Block name="Expected output" text={samples[selectedCase].output} />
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

function RunOutput({ result: { status, message, cases } }: { result: RunResult }) {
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
      <Block name="Input" text={input} />
      <Block name="Your output" text={output} tone={verdict === "WA" ? "bad" : undefined} />
      {expected !== undefined && <Block name="Expected output" text={expected} tone={verdict === "WA" ? "good" : undefined} />}
      {error && <Block name={verdict === "RE" || verdict === "MLE" ? "Error" : "Debug output (stderr)"} text={error} tone={verdict === "RE" ? "bad" : undefined} />}
    </div>
  );
}

function describeRun(cases: RunCase[], failed: number) {
  const verdict = cases[failed]?.verdict;
  if (verdict) return VERDICT_NAMES[verdict];
  return cases[0].expected === undefined ? "Finished" : "All samples passed";
}

function Verdict({ result: { status, passed = 0, total = 0, timeMs, message } }: { result: SubmissionResult }) {
  const hasRun = status !== "CE" && status !== "IE";
  const failed = message ? readWrongAnswer(message) : null;
  return (
    <div role="status">
      <h2 className={`ws-verdict ${status === "AC" ? "ws-good" : "ws-bad"}`}>{VERDICT_NAMES[status]}</h2>
      {hasRun && (
        <>
          <p className="ws-muted mt-1 text-sm">
            {passed} of {total} tests passed · slowest {timeMs} ms
          </p>
          <div className="ws-bar" aria-hidden="true">
            <div
              className={status === "AC" ? "ws-bar-good" : "ws-bar-bad"}
              style={{ width: `${total ? (passed / total) * 100 : 0}%` }}
            />
          </div>
        </>
      )}
      {failed ? (
        <>
          <p className="ws-muted my-3 text-sm">{failed.title}</p>
          <Block name="Input" text={failed.input} />
          <Block name="Your output" text={failed.actual} tone="bad" />
          <Block name="Expected output" text={failed.expected} tone="good" />
        </>
      ) : (
        message && <pre className={`ws-block mt-3 ${hasRun ? "" : "ws-bad"}`}>{message}</pre>
      )}
    </div>
  );
}

function Block({ name, text, tone }: { name: string; text: string; tone?: "good" | "bad" }) {
  return (
    <div className="mb-3">
      <div className="ws-label">{name}</div>
      <pre className={`ws-block ${tone ? `ws-${tone}` : ""}`}>{text || <span className="ws-muted">(empty)</span>}</pre>
    </div>
  );
}

/** Splits the evaluator's message for a wrong answer on a sample test, see describeFailure there. */
function readWrongAnswer(message: string) {
  const match = message.match(/^(.*)\n\nInput:\n([\s\S]*?)\n\nExpected:\n([\s\S]*?)\n\nYour output:\n?([\s\S]*)$/);
  return match && { title: match[1], input: match[2], expected: match[3], actual: match[4] };
}

export default ResultPanel;
