import { type Checker, type CodeStub, isScriptLanguage, type Language, type ProblemContent, scriptStart, TABLE_LANGUAGES, TABLE_STUBS } from "codedex-shared/contracts";
import { useState } from "react";

import { generateCode } from "../../../api/admin";
import Languages from "../../../constants/Languages";
import { languageName } from "../../../utils/format";
import useAction from "../../../hooks/useAction";
import { ErrorText } from "../parts";
import CodeEditor from "./CodeEditor";
import SignatureForm from "./SignatureForm";
import type { DraftState } from "./useDraft";

const CHECKERS: { type: Checker["type"]; name: string; hint: string }[] = [
  { type: "exact", name: "The same text", hint: "Spaces at the end of lines don't matter" },
  { type: "float", name: "Numbers, nearly the same", hint: "For results with decimals" },
  { type: "unordered", name: "In any order", hint: "The items of a list, or the lines" },
  { type: "custom", name: "My own check in Python", hint: "For problems with several right answers" },
];
const CUSTOM = `def check(input, expected, actual):
    return expected.split() == actual.split()
`;

const newChecker = (type: Checker["type"]): Checker =>
  type === "float" ? { type, tolerance: 0.000001 } : type === "custom" ? { type, code: CUSTOM } : { type };

/** The code of one language: what is around the solution, what users start with, and the reference solution. */
function LanguageCode({ problemId, language, draft }: { problemId: string; language: Language; draft: DraftState }) {
  const { content, change } = draft;
  const { run, isBusy, error } = useAction();
  const stub = content.codeStubs.find((stub) => stub.language === language);
  // There is no code around a solution for tables
  const tableLanguage = TABLE_LANGUAGES.find((value) => value === language);
  const isScript = isScriptLanguage(language);
  const hasMethod = !tableLanguage && !isScript;
  if (!stub) {
    const signature = hasMethod ? content.signature : undefined;
    const add = async () => {
      const made = signature && (await generateCode(signature)).find((stub) => stub.language === language);
      const added = made ?? { language, startSnippet: isScript ? scriptStart("file.txt") : "", userSnippet: tableLanguage ? TABLE_STUBS[tableLanguage] : "", endSnippet: "" };
      change(({ codeStubs }) => (codeStubs.some((stub) => stub.language === language) ? {} : { codeStubs: [...codeStubs, added] }));
    };
    return (
      <div className="flex flex-col items-start gap-2">
        <button className="btn btn-sm" disabled={isBusy} onClick={() => run(add)}>
          Add {languageName(language)}
        </button>
        <p className="ws-muted text-sm">{isScript ? "The input of each test is what a file contains, and the output is what a script prints. The code before the solution names the file." : tableLanguage ? "The input of each test is SQL that makes the tables, and the output is the table that a solution finds, as CSV with the names of the columns. For all of PostgreSQL, MySQL and Pandas, use only SQL that every database knows." : signature ? "Its code is made from the method above. Then only a reference solution is missing." : "Describe the method above to get the code made for you, or write it yourself."}</p>
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }

  const setStub = (changes: Partial<CodeStub>) =>
    change(({ codeStubs }) => ({ codeStubs: codeStubs.map((stub) => (stub.language === language ? { ...stub, ...changes } : stub)) }));
  /** Without code, there is no solution. */
  const setSolution = (code: string) =>
    change(({ solutions }) => {
      const others = solutions.filter((solution) => solution.language !== language);
      if (!code.trim()) return { solutions: others };
      const isThere = others.length < solutions.length;
      return { solutions: isThere ? solutions.map((solution) => (solution.language === language ? { language, code } : solution)) : [...solutions, { language, code }] };
    });
  const remove = () =>
    change(({ codeStubs, solutions }) => ({
      codeStubs: codeStubs.filter((stub) => stub.language !== language),
      solutions: solutions.filter((solution) => solution.language !== language),
    }));

  const path = (part: string) => `admin.${problemId}.${language}.${part}`;
  const editor = { language };
  return (
    <>
      {!tableLanguage && <CodeEditor {...editor} key={path("start")} path={path("start")} label="Before the solution" hint={isScript ? "Saves the input as a file. Users don't see it" : "Such as imports. Users don't see it"} value={stub.startSnippet} onChange={(startSnippet) => setStub({ startSnippet })} />}
      <CodeEditor {...editor} key={path("user")} path={path("user")} label="What users start with" value={stub.userSnippet} onChange={(userSnippet) => setStub({ userSnippet })} />
      {!tableLanguage && <CodeEditor {...editor} key={path("end")} path={path("end")} label="After the solution" hint="Reads the input, calls the solution and prints the result. Users don't see it" value={stub.endSnippet} onChange={(endSnippet) => setStub({ endSnippet })} />}
      <CodeEditor
        {...editor}
        key={path("solution")}
        path={path("solution")}
        label="Reference solution"
        hint="Only the part that a user would write. It has to pass all tests before the problem can be published"
        value={content.solutions.find((solution) => solution.language === language)?.code ?? ""}
        onChange={setSolution}
      />
      <button className="btn btn-sm self-start" onClick={remove}>
        Remove {languageName(language)}
      </button>
    </>
  );
}

function NumberField({ label, hint, value, onChange, ...input }: { label: string; hint: string; value: number | undefined; onChange: (value: number | undefined) => void; min: number; max: number; step?: number }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium">{label}</span>
      <input type="number" className="input input-bordered input-sm" value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} {...input} />
      <span className="ws-muted text-xs">{hint}</span>
    </label>
  );
}

function CodeTab({ problemId, draft }: { problemId: string; draft: DraftState }) {
  const { content, change } = draft;
  const { checker, limits } = content;
  const [language, setLanguage] = useState<Language>(content.codeStubs[0]?.language ?? "PYTHON");
  const setLimits = (changes: ProblemContent["limits"]) => change(({ limits }) => ({ limits: { ...limits, ...changes } }));
  return (
    <div className="admin-form">
      <SignatureForm draft={draft} />
      <div role="group" aria-label="Language" className="flex flex-wrap gap-1">
        {Languages.map(({ value, languageName }) => (
          <button key={value} className={`btn btn-sm ${value === language ? "btn-primary" : ""}`} aria-pressed={value === language} onClick={() => setLanguage(value)}>
            {languageName}
            {content.codeStubs.some((stub) => stub.language === value) && <span title="Added">✓</span>}
          </button>
        ))}
      </div>
      <LanguageCode problemId={problemId} language={language} draft={draft} />

      <h2 className="mt-4">How outputs are checked</h2>
      <div className="admin-pair">
        <label className="flex flex-col gap-1">
          <span className="font-medium">An output is right if it is</span>
          <select className="select select-bordered select-sm" value={checker.type} onChange={(e) => change(() => ({ checker: newChecker(e.target.value as Checker["type"]) }))}>
            {CHECKERS.map(({ type, name }) => (
              <option key={type} value={type}>
                {name}
              </option>
            ))}
          </select>
          <span className="ws-muted text-xs">{CHECKERS.find(({ type }) => type === checker.type)?.hint}</span>
        </label>
        {checker.type === "float" && (
          <NumberField label="Allowed difference" hint="Absolute or relative" min={0} max={1} step={0.000001} value={checker.tolerance} onChange={(tolerance = 0) => change(() => ({ checker: { type: "float", tolerance } }))} />
        )}
      </div>
      {checker.type === "custom" && (
        <CodeEditor path={`admin.${problemId}.checker`} label="The check" language="PYTHON" value={checker.code} onChange={(code) => change(() => ({ checker: { type: "custom", code } }))} />
      )}

      <h2 className="mt-4">Limits for each test</h2>
      <div className="admin-pair">
        <NumberField label="Time in milliseconds" hint="100 to 10000. Empty for the usual one. All languages but C, C++ and Go get twice as much" min={100} max={10000} value={limits.timeMs} onChange={(timeMs) => setLimits({ timeMs })} />
        <NumberField label="Memory in MB" hint="128 to 1024. Empty for the usual one" min={128} max={1024} value={limits.memoryMb} onChange={(memoryMb) => setLimits({ memoryMb })} />
      </div>
    </div>
  );
}

export default CodeTab;
