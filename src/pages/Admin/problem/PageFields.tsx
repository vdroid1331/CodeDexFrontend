import { MAX_PAGE_TESTS, type PageFiles, type Question } from "codedex-shared/contracts";
import { useEffect, useRef, useState } from "react";

import { PAGE_FILES } from "../../../constants/pageFiles";
import runTests, { type TestResult } from "../../../frame/runTests";
import TestResults from "../../Pages/TestResults";
import CodeEditor from "./CodeEditor";

type PageQuestion = Extract<Question, { type: "page" }>;

/** What a page starts with, its solution, and its tests. They can be tried here, in the same way as users run them. */
function PageFields({ problemId, question, onChange }: { problemId: string; question: PageQuestion; onChange: (question: PageQuestion) => void }) {
  const { library, files, solution, setup, tests } = question;
  const [tried, setTried] = useState<{ what: "solution" | "files"; results: TestResult[]; isRunning: boolean } | null>(null);
  const controller = useRef<AbortController>();
  useEffect(() => () => controller.current?.abort(), []);

  const set = (changes: Partial<PageQuestion>) => onChange({ ...question, ...changes });
  const setTest = (index: number, changes: Partial<(typeof tests)[number]>) => set({ tests: tests.map((test, i) => (i === index ? { ...test, ...changes } : test)) });
  const toggleFile = (id: keyof PageFiles, isThere: boolean) => set({ files: { ...files, [id]: isThere ? "" : undefined }, solution: { ...solution, [id]: isThere ? "" : undefined } });
  const attempt = async (what: "solution" | "files") => {
    controller.current?.abort();
    controller.current = new AbortController();
    const { signal } = controller.current;
    setTried({ what, results: [], isRunning: true });
    const results = await runTests({ library, setup, files: question[what] }, tests, { signal, onResult: (results) => !signal.aborted && setTried({ what, results, isRunning: true }) });
    if (!signal.aborted) setTried({ what, results, isRunning: false });
  };

  return (
    <>
      <label className="flex max-w-xs flex-col gap-1">
        <span className="font-medium">Library</span>
        <select className="select select-bordered select-sm" value={library} onChange={(e) => set({ library: e.target.value as PageQuestion["library"] })}>
          <option value="none">None</option>
          <option value="react">React 18, where the JavaScript exports the app by default</option>
        </select>
      </label>
      <fieldset className="flex flex-wrap gap-4">
        <legend className="mb-2 font-medium">Files that users get</legend>
        {PAGE_FILES.map(({ id, name }) => (
          <label key={id} className="ws-check">
            <input type="checkbox" checked={files[id] !== undefined} onChange={(e) => toggleFile(id, e.target.checked)} />
            {name}
          </label>
        ))}
      </fieldset>
      {PAGE_FILES.filter(({ id }) => files[id] !== undefined).map(({ id, name, monaco }) => (
        <div key={id} className="admin-pair">
          <CodeEditor path={`${problemId}.files.${id}`} label={`${name} at the start`} monaco={monaco} value={files[id] ?? ""} onChange={(text) => set({ files: { ...files, [id]: text } })} />
          <CodeEditor path={`${problemId}.solution.${id}`} label={`${name} of the solution`} monaco={monaco} value={solution[id] ?? ""} onChange={(text) => set({ solution: { ...solution, [id]: text } })} />
        </div>
      ))}
      <CodeEditor
        path={`${problemId}.setup`}
        label="Setup"
        hint="JavaScript that runs first, for example stopClock() or serve(({ url }) => ({ body: [] })). Users don't see it, but could find it."
        monaco="javascript"
        value={setup}
        onChange={(setup) => set({ setup })}
      />
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 font-medium">Tests</legend>
        <p className="ws-muted text-sm">
          Each one starts with a new page, and fails if its JavaScript throws an error, such as <code>ok(all("button").length === 2, "There should be two buttons")</code>. All helpers are in <code>scripts/frontend/README.md</code> of the problem service.
        </p>
        {tests.map(({ name, code, width }, i) => (
          <div key={i} role="group" aria-label={`Test ${i + 1}`} className="flex flex-col gap-3 border-b border-[var(--line)] pb-4">
            <div className="flex items-center gap-3">
              <input className="input input-bordered input-sm min-w-0 flex-1" aria-label={`Name of test ${i + 1}`} placeholder="What has to be so" maxLength={200} value={name} onChange={(e) => setTest(i, { name: e.target.value })} />
              <input
                className="input input-bordered input-sm w-32"
                type="number"
                min={200}
                max={2000}
                aria-label={`Width of the window in test ${i + 1}`}
                placeholder="1000 px"
                value={width ?? ""}
                onChange={(e) => setTest(i, { width: e.target.value ? Number(e.target.value) : undefined })}
              />
              <button className="btn btn-sm" aria-label={`Remove test ${i + 1}`} onClick={() => set({ tests: tests.filter((_, other) => other !== i) })}>
                ×
              </button>
            </div>
            <CodeEditor path={`${problemId}.test.${i}`} label={`Code of test ${i + 1}`} monaco="javascript" value={code} onChange={(code) => setTest(i, { code })} />
          </div>
        ))}
      </fieldset>
      <button className="btn btn-sm self-start" disabled={tests.length >= MAX_PAGE_TESTS} onClick={() => set({ tests: [...tests, { name: "", code: "" }] })}>
        Add a test
      </button>
      <section aria-label="Try the tests">
        <p className="mb-2 font-medium">Try the tests</p>
        <p className="ws-muted mb-3 text-sm">The solution has to pass all of them, and the files from the start shouldn't.</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-sm" disabled={tried?.isRunning || tests.length === 0} onClick={() => attempt("solution")}>
            Test the solution
          </button>
          <button className="btn btn-sm" disabled={tried?.isRunning || tests.length === 0} onClick={() => attempt("files")}>
            Test the start
          </button>
        </div>
        {tried && (
          <>
            <p role="status" className="mb-1 mt-4 font-semibold">
              {tried.what === "solution" ? "The solution" : "The start"}: {tried.results.filter(({ isPassed }) => isPassed).length} of {tests.length} passed
            </p>
            <TestResults tests={tests} results={tried.results} isRunning={tried.isRunning} />
          </>
        )}
      </section>
    </>
  );
}

export default PageFields;
