import "../../../utils/monaco";

import { DiffEditor } from "@monaco-editor/react";
import type { AdminProblem, PageFiles, ProblemVersionDetails, Question } from "codedex-shared/contracts";
import { useState } from "react";

import { restoreVersion, useNames, useProblemVersion, useProblemVersions } from "../../../api/admin";
import { Failure, Loading } from "../../../components/States";
import useEditorSettings from "../../../hooks/useEditorSettings";
import { languageName } from "../../../utils/format";
import { ConfirmDialog, Table, Time } from "../parts";
import type { Update } from "./TestsTab";

const ACTIONS: Record<string, string> = {
  import: "Added by a script",
  create: "Created",
  save: "Edited",
  "add-test": "Added a test",
  "change-test": "Changed a test",
  "delete-test": "Deleted a test",
  "move-test": "Moved a test",
  "import-tests": "Uploaded tests",
  "generate-outputs": "Generated outputs",
  "generate-tests": "Made tests from code",
  restore: "Restored an old version",
};

/** What is right, line by line. */
function describe(question: Question) {
  if (question.type === "number") return `${question.answer ?? "?"} ${question.unit}, ${question.tolerance} more or less`;
  if (question.type === "written" || question.type === "design") {
    const estimates = question.type === "design" ? question.estimates.map(({ text, answer, unit, tolerance }) => `${text} ${answer ?? "?"} ${unit}, ${tolerance} more or less`) : [];
    return [...estimates, ...question.checklist.map((text) => `[ ] ${text}`)].join("\n");
  }
  if (question.type === "page") {
    const files = (name: string, files: PageFiles) => Object.entries(files).map(([language, code]) => `${name}, ${language}:\n${code}`);
    return [
      question.library === "react" ? "With React" : "Without a library",
      ...files("Start", question.files),
      ...files("Solution", question.solution),
      `Setup:\n${question.setup}`,
      ...question.tests.map(({ name, code, width }) => `Test, ${name}${width ? ` (${width} px)` : ""}:\n${code}`),
    ].join("\n");
  }
  const { options, hasSeveral, isShuffled } = question;
  return [hasSeveral ? "Several can be chosen" : "One can be chosen", isShuffled ? "In any order" : "In this order", ...options.map(({ text, isRight }) => `[${isRight ? "x" : " "}] ${text}`)].join("\n");
}

/** A version as one text, so that two can be compared line by line. */
function toText({ content, tests }: ProblemVersionDetails) {
  const { kind, question, title, slug, difficulty, tags, checker, limits, signature, codeStubs, solutions, description, editorial } = content;
  const { type, ...options } = checker;
  const judging = [`Checked by: ${type}`, ...Object.values(options), `Time: ${limits.timeMs ?? "as usual"}`, `Memory: ${limits.memoryMb ?? "as usual"}`];
  const part = (name: string, text: string) => `──── ${name} ────\n${text}\n`;
  return [
    part("Problem", [`Title: ${title}`, `Address: ${slug}`, `Difficulty: ${difficulty}`, `Tags: ${tags.join(", ")}`, ...(kind === "code" ? judging : [])].join("\n")),
    ...(question ? [part("Answer", describe(question))] : []),
    ...(signature ? [part("Method", `${signature.name}(${signature.params.map(({ name, type }) => `${name}: ${type}`).join(", ")}): ${signature.returns}${signature.sortAnswer ? ", sorted" : ""}`)] : []),
    ...(kind === "code" ? [part("Tests", [`Tests: ${tests.count}`, `Samples: ${tests.samples}`, `Fingerprint: ${tests.hash.slice(0, 12)}`].join("\n"))] : []),
    part(kind === "code" ? "Statement" : "Question", description),
    part({ code: "Editorial", choice: "Explanation", written: "Model answer", page: "Explanation" }[kind], editorial),
    ...codeStubs.flatMap(({ language, startSnippet, userSnippet, endSnippet }) => [
      part(`${languageName(language)}: before the solution`, startSnippet),
      part(`${languageName(language)}: what users start with`, userSnippet),
      part(`${languageName(language)}: after the solution`, endSnippet),
      part(`${languageName(language)}: reference solution`, solutions.find((solution) => solution.language === language)?.code ?? ""),
    ]),
  ].join("\n");
}

function Comparison({ id, from, to }: { id: string; from: number; to: number }) {
  const [{ theme, fontSize, scopeLines }] = useEditorSettings();
  const older = useProblemVersion(id, from);
  const newer = useProblemVersion(id, to);
  const error = older.error ?? newer.error;
  if (error) return <Failure error={error} />;
  if (!older.data || !newer.data) return <Loading rows={3} />;
  return (
    <div className="admin-editor">
      <DiffEditor
        height={520}
        original={toText(older.data)}
        modified={toText(newer.data)}
        language="plaintext"
        // Versions never change, so the editor can keep them
        originalModelPath={`version.${id}.${from}`}
        modifiedModelPath={`version.${id}.${to}`}
        keepCurrentOriginalModel
        keepCurrentModifiedModel
        theme={theme}
        options={{
          readOnly: true,
          domReadOnly: true,
          fontSize,
          guides: { indentation: scopeLines },
          minimap: { enabled: false },
          automaticLayout: true,
          scrollBeyondLastLine: false,
          wordWrap: "on",
          hideUnchangedRegions: { enabled: true },
          scrollbar: { alwaysConsumeMouseWheel: false },
        }}
      />
    </div>
  );
}

function HistoryTab({ problem, update }: { problem: AdminProblem; update: Update }) {
  const { id, version: latest } = problem;
  const [page, setPage] = useState(1);
  const query = useProblemVersions(id, latest, page);
  const nameOf = useNames(query.data?.items.map(({ actorId }) => actorId) ?? []);
  const [compared, setCompared] = useState<number | null>(null);
  const [restoring, setRestoring] = useState<number | null>(null);
  return (
    <>
      <Table
        query={query}
        page={page}
        onChangePage={setPage}
        name={["version", "versions"]}
        empty=""
        columns={["Version", "What", "Who", "When", ""]}
        row={({ version, action, actorId, createdAt, isPublished }) => (
          <tr key={version}>
            <td>
              {version} {isPublished && <span className="ws-chip ws-easy">Published</span>}
            </td>
            <td>{ACTIONS[action] ?? action}</td>
            <td>{nameOf(actorId)}</td>
            <td>
              <Time date={createdAt} />
            </td>
            <td className="text-right">
              {version === latest ? (
                <span className="ws-muted">Latest</span>
              ) : (
                <>
                  <button className="btn btn-xs" aria-label={`Compare version ${version}`} aria-pressed={compared === version} onClick={() => setCompared(compared === version ? null : version)}>
                    Compare
                  </button>{" "}
                  <button className="btn btn-xs" aria-label={`Restore version ${version}`} onClick={() => setRestoring(version)}>
                    Restore
                  </button>
                </>
              )}
            </td>
          </tr>
        )}
      />
      {compared !== null && compared !== latest && (
        <section className="mt-6" aria-label="Comparison">
          <h2 className="mb-3">
            From version {compared} to version {latest}
          </h2>
          <Comparison key={`${compared}-${latest}`} id={id} from={compared} to={latest} />
        </section>
      )}
      {restoring !== null && (
        <ConfirmDialog title={`Restore version ${restoring}`} confirm="Restore" onConfirm={() => update((version) => restoreVersion(id, version, restoring))} onClose={() => setRestoring(null)}>
          <p>It becomes a new version with the same content and tests. Nothing is lost, and users see no change until you publish it.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

export default HistoryTab;
