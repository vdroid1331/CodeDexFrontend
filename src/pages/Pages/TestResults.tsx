import { PAGE_WIDTH, type PageTest } from "codedex-shared/contracts";

import Icon from "../../components/Icon";
import type { TestResult } from "../../frame/runTests";
import { Logs } from "./Preview";

/** All tests, with what came out so far. Nothing about them is secret, since users should see what they have to do. */
function TestResults({ tests, results, isRunning, isPage = true }: { tests: PageTest[]; results: TestResult[]; isRunning: boolean; isPage?: boolean }) {
  return (
    <ul className="row-list">
      {tests.map(({ name, code, width }, i) => {
        const result = results[i] as TestResult | undefined;
        const state = result ? (result.isPassed ? "Passed" : "Failed") : isRunning && i === results.length ? "Running" : "Not run yet";
        return (
          <li key={i} className="px-4 py-3">
            <p className="flex items-start gap-2">
              <span className={`mt-0.5 flex-none ${result ? (result.isPassed ? "ws-good" : "ws-bad") : "ws-muted"}`} title={state}>
                <Icon name={result ? (result.isPassed ? "solved" : "remove") : "testcase"} />
                <span className="sr-only">{state}:</span>
              </span>
              <span className="min-w-0">{name}</span>
            </p>
            <div className="ml-7">
              {result?.message && <p className="ws-bad mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{result.message}</p>}
              {result && result.logs.length > 0 && <Logs logs={result.logs} />}
              <details className="mt-1">
                <summary className="ws-muted cursor-pointer text-sm">What it does{isPage && `, in a window of ${width ?? PAGE_WIDTH} px`}</summary>
                <pre className="ws-block mt-2">{code.trim()}</pre>
              </details>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default TestResults;
