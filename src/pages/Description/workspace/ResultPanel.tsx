import type { SubmissionResult } from "codedex-shared/contracts";
import { useState } from "react";

import { Problem } from "../../../api";
import { VERDICT_NAMES } from "../../../constants/Verdicts";
import type { SubmissionState } from "../../../hooks/useSubmission";
import Tabs from "./Tabs";

export type ResultTab = "testcase" | "result";

type ResultPanelProps = {
  problem: Problem;
  state: SubmissionState;
  tab: ResultTab;
  onChangeTab: (tab: ResultTab) => void;
};

function ResultPanel({ problem, state, tab, onChangeTab }: ResultPanelProps) {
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
        {tab === "testcase" ? <Samples samples={problem.testCases ?? []} /> : <Result state={state} />}
      </div>
    </section>
  );
}

function Samples({ samples }: { samples: { input: string; output: string }[] }) {
  const [index, setIndex] = useState(0);
  const sample = samples[index];
  if (!sample) return <p className="ws-muted">This problem has no sample tests.</p>;
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        {samples.map((_, i) => (
          <button key={i} className="ws-case" aria-pressed={i === index} onClick={() => setIndex(i)}>
            Case {i + 1}
          </button>
        ))}
      </div>
      <Block name="Input" text={sample.input} />
      <Block name="Expected output" text={sample.output} />
    </>
  );
}

function Result({ state }: { state: SubmissionState }) {
  if (state.phase === "idle") return <p className="ws-muted">Submit your code to see the result here.</p>;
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
  return <Verdict result={state.result} />;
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
