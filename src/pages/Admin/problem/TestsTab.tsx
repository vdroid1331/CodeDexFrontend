import { useQuery } from "@tanstack/react-query";
import { type AdminProblem, type Language, MAX_TESTS_BYTES, type TestCase } from "codedex-shared/contracts";
import { type FormEvent, useState } from "react";

import { deleteTest, fetchTest, generateOutputs, importTests, moveTest, saveTest, useProblemTests } from "../../../api/admin";
import { allowanceQuery } from "../../../api/ai";
import { useUser } from "../../../api/session";
import Dialog from "../../../components/Dialog";
import { Block } from "../../../components/Verdict";
import useAction from "../../../hooks/useAction";
import { languageName } from "../../../utils/format";
import { ConfirmDialog, ErrorText, Table } from "../parts";
import { solvedLanguages } from "./solvedLanguages";
import SuggestDialog from "./SuggestDialog";

/** Runs a change, and shows the problem as it is afterwards. */
export type Update = (action: (version: number) => Promise<AdminProblem>) => Promise<unknown>;

const LARGE = 20000; // characters that a text field can show without getting slow

function TestDialog({ index, test, update, problemId, onClose }: { index?: number; test: TestCase; update: Update; problemId: string; onClose: () => void }) {
  const [values, setValues] = useState(test);
  const { run, isBusy, error } = useAction();
  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (await run(() => update((version) => saveTest(problemId, version, index, values)))) onClose();
  };
  return (
    <Dialog title={index === undefined ? "New test" : `Test ${index + 1}`} onClose={onClose}>
      <form className="admin-form" onSubmit={onSubmit}>
        {(["input", "output"] as const).map((name) => (
          <label key={name} className="flex flex-col gap-1 text-sm">
            {name === "input" ? "Input" : "Expected output"}
            <textarea className="textarea textarea-bordered" rows={5} value={values[name]} onChange={(e) => setValues({ ...values, [name]: e.target.value })} />
          </label>
        ))}
        <label className="ws-check">
          <input type="checkbox" checked={values.isSample} onChange={(e) => setValues({ ...values, isSample: e.target.checked })} />
          Sample: users see it
        </label>
        <ErrorText>{error}</ErrorText>
        <button className="btn btn-primary btn-sm self-end" disabled={isBusy}>
          Save the test
        </button>
      </form>
    </Dialog>
  );
}

function ImportDialog({ problem, update, onClose }: { problem: AdminProblem; update: Update; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"append" | "replace">("append");
  return (
    <ConfirmDialog
      title="Add tests from a ZIP file"
      confirm={mode === "replace" ? `Replace ${problem.tests.count} tests` : "Add the tests"}
      isDangerous={mode === "replace"}
      disabled={!file}
      onConfirm={() => update((version) => importTests(problem.id, version, file!, mode))}
      onClose={onClose}
    >
      <p className="text-sm">
        One file for each input, such as <code>1.in</code>, and one with its output, <code>1.out</code> or <code>1.ans</code>. Files that start with <code>sample</code> become samples. Outputs can be missing, and be
        generated later.
      </p>
      <input type="file" accept=".zip" aria-label="ZIP file" className="file-input file-input-bordered file-input-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      <select className="select select-bordered select-sm" aria-label="What happens to the old tests" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
        <option value="append">Keep the tests that are there</option>
        <option value="replace">Replace all tests</option>
      </select>
    </ConfirmDialog>
  );
}

function OutputsDialog({ problem, update, onClose }: { problem: AdminProblem; update: Update; onClose: () => void }) {
  const languages = solvedLanguages(problem);
  const [language, setLanguage] = useState<Language | undefined>(languages[0]);
  return (
    <ConfirmDialog
      title="Generate the outputs"
      confirm={`Generate ${problem.tests.count} outputs`}
      disabled={!language}
      onConfirm={() => update((version) => generateOutputs(problem.id, version, language!))}
      onClose={onClose}
    >
      <p>
        Runs a reference solution on all {problem.tests.count} tests, and replaces their expected outputs with what it prints. The old ones stay in the history.
      </p>
      {languages.length > 0 ? (
        <select className="select select-bordered select-sm" aria-label="Solution" value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
          {languages.map((language) => (
            <option key={language} value={language}>
              {languageName(language)}
            </option>
          ))}
        </select>
      ) : (
        <p className="ws-bad">Save a reference solution first.</p>
      )}
    </ConfirmDialog>
  );
}

/** What became of the last tests that were made from code. */
function MadeTests({ validation }: { validation: NonNullable<AdminProblem["validation"]> }) {
  const [{ verdict, passed, total, message }] = validation.results;
  return (
    <section className="card-box mb-4" aria-label="Made tests" role="status">
      {!verdict ? (
        <span className="flex items-center gap-3">
          <span className="ws-spinner" /> The tests are being made, with the outputs of your solution…
        </span>
      ) : (
        <>
          <p>{verdict === "IE" ? "The judge could not make the tests. Please try again." : verdict === "CE" ? "Your reference solution doesn't compile, so there are no new tests." : `${passed} of ${total} tests were added.`}</p>
          {message && verdict !== "IE" && <pre className="ws-block mt-2">{message}</pre>}
        </>
      )}
    </section>
  );
}

function TestsTab({ problem, update }: { problem: AdminProblem; update: Update }) {
  const { id, version, tests, validation } = problem;
  const { data: allowance } = useQuery(allowanceQuery(useUser()?.id));
  const [page, setPage] = useState(1);
  const query = useProblemTests(id, version, page);
  const { run, isBusy, error } = useAction();
  const [open, setOpen] = useState<{ index?: number; test: TestCase } | null>(null);
  const [viewing, setViewing] = useState<{ index: number; test: TestCase } | null>(null);
  const [asking, setAsking] = useState<"import" | "outputs" | "suggest" | { delete: number } | null>(null);

  const edit = (index: number) =>
    run(async () => {
      const test = await fetchTest(id, index);
      // Editing a huge text would freeze the page
      if (test.input.length + test.output.length > LARGE) setViewing({ index, test });
      else setOpen({ index, test });
    });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto">
          {tests.samples} {tests.samples === 1 ? "sample" : "samples"} · {Math.ceil(tests.bytes / 1024).toLocaleString("en")} KB of {MAX_TESTS_BYTES / 1024 / 1024} MB used
        </p>
        {allowance?.isOn && (
          <button className="btn btn-sm" onClick={() => setAsking("suggest")}>
            Suggest tests
          </button>
        )}
        <button className="btn btn-sm" onClick={() => setAsking("import")}>
          Upload a ZIP
        </button>
        <button className="btn btn-sm" disabled={tests.count === 0} onClick={() => setAsking("outputs")}>
          Generate outputs
        </button>
        <button className="btn btn-primary btn-sm" onClick={() => setOpen({ test: { input: "", output: "", isSample: tests.samples === 0 } })}>
          Add a test
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
      {validation?.kind === "tests" && <MadeTests key={validation.id} validation={validation} />}
      <Table
        query={query}
        page={page}
        onChangePage={setPage}
        name={["test", "tests"]}
        empty="There are no tests yet."
        columns={["#", "Input", "Expected output", "Kind", ""]}
        row={({ index, input, output, isSample }) => (
          <tr key={index}>
            <td>{index + 1}</td>
            <td className="admin-text">
              <pre className="admin-mono max-h-24 overflow-auto whitespace-pre-wrap">{input}</pre>
            </td>
            <td className="admin-text">
              <pre className="admin-mono max-h-24 overflow-auto whitespace-pre-wrap">{output || <span className="ws-muted">(empty)</span>}</pre>
            </td>
            <td>{isSample ? <span className="ws-chip ws-easy">Sample</span> : <span className="ws-chip">Hidden</span>}</td>
            <td className="text-right">
              <button className="btn btn-xs" aria-label={`Move test ${index + 1} up`} disabled={isBusy || index === 0} onClick={() => run(() => update((version) => moveTest(id, version, index, index - 1)))}>
                ↑
              </button>{" "}
              <button className="btn btn-xs" aria-label={`Move test ${index + 1} down`} disabled={isBusy || index === tests.count - 1} onClick={() => run(() => update((version) => moveTest(id, version, index, index + 1)))}>
                ↓
              </button>{" "}
              <button className="btn btn-xs" aria-label={`Edit test ${index + 1}`} disabled={isBusy} onClick={() => edit(index)}>
                Edit
              </button>{" "}
              <button className="btn btn-xs" aria-label={`Delete test ${index + 1}`} disabled={isBusy} onClick={() => setAsking({ delete: index })}>
                Delete
              </button>
            </td>
          </tr>
        )}
      />
      {open && <TestDialog problemId={id} update={update} index={open.index} test={open.test} onClose={() => setOpen(null)} />}
      {viewing && (
        <Dialog title={`Test ${viewing.index + 1}`} onClose={() => setViewing(null)}>
          <p>This test is too large to edit here. Upload it in a ZIP file instead.</p>
          <Block name="Input" text={viewing.test.input.slice(0, LARGE)} />
          <Block name="Expected output" text={viewing.test.output.slice(0, LARGE)} />
        </Dialog>
      )}
      {asking === "suggest" && <SuggestDialog problem={problem} update={update} onClose={() => setAsking(null)} />}
      {asking === "import" && <ImportDialog problem={problem} update={update} onClose={() => setAsking(null)} />}
      {asking === "outputs" && <OutputsDialog problem={problem} update={update} onClose={() => setAsking(null)} />}
      {asking !== null && typeof asking === "object" && (
        <ConfirmDialog title={`Delete test ${asking.delete + 1}`} confirm="Delete" isDangerous onConfirm={() => update((version) => deleteTest(id, version, asking.delete))} onClose={() => setAsking(null)}>
          <p>It stays in the history, so it can be restored.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

export default TestsTab;
