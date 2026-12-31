import { useQueryClient } from "@tanstack/react-query";
import { importQuestionsSchema, type ImportResult, MAX_IMPORTED } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { importQuestions } from "../../api/admin";
import { useUser } from "../../api/session";
import Dialog from "../../components/Dialog";
import useAction from "../../hooks/useAction";
import { plural } from "../../utils/format";
import { ErrorText } from "./parts";
import { can } from "./sections";

const EXAMPLE = `{
  "questions": [
    {
      "title": "Hosts in a subnet",
      "difficulty": "easy",
      "tags": ["Networks"],
      "description": "The question, in Markdown",
      "question": { "type": "number", "answer": 62, "unit": "devices" },
      "editorial": "The explanation, in Markdown"
    },
    {
      "title": "Two at once",
      "difficulty": "medium",
      "description": "What is this called?",
      "question": {
        "type": "options",
        "options": [{ "text": "A lost update", "isRight": true }, { "text": "A dirty read" }]
      },
      "editorial": "The explanation"
    },
    {
      "title": "A disagreement",
      "difficulty": "easy",
      "description": "Tell me about it.",
      "question": { "type": "written", "checklist": ["Says how it ended"] },
      "editorial": "A model answer"
    }
  ]
}`;

/** Where in the file something is wrong, such as `questions[3].title`. */
const toPlace = (path: PropertyKey[]) => path.map((part) => (typeof part === "number" ? `[${part + 1}]` : `.${String(part)}`)).join("").replace(/^\./, "");

function read(text: string) {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file is no valid JSON");
  }
  // A list alone is fine, too
  const result = importQuestionsSchema.safeParse(Array.isArray(data) ? { questions: data } : data);
  if (!result.success) {
    const [{ path, message }] = result.error.issues;
    throw new Error(`${toPlace(path) || "The file"}: ${message}`);
  }
  return result.data;
}

function ImportQuestionsDialog({ onClose }: { onClose: () => void }) {
  const user = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [file, setFile] = useState<File>();
  const [isPublished, setIsPublished] = useState(false);
  const [result, setResult] = useState<ImportResult>();

  if (result) {
    return (
      <Dialog title="Questions uploaded" onClose={onClose}>
        <p role="status">
          {plural(result.created, "question")} added{result.published > 0 && `, ${result.published} of them published`}.
        </p>
        {result.skipped.length > 0 && (
          <details>
            <summary className="cursor-pointer">{plural(result.skipped.length, "title was", "titles were")} there already</summary>
            <ul className="ws-muted mt-2 list-disc pl-5 text-sm">
              {result.skipped.map((title) => (
                <li key={title}>{title}</li>
              ))}
            </ul>
          </details>
        )}
        {result.incomplete.length > 0 && (
          <div>
            <p className="mb-2">These are drafts, because something is missing:</p>
            <ul className="list-disc pl-5 text-sm">
              {result.incomplete.map(({ id, title, missing }) => (
                <li key={id}>
                  <Link className="link" to={`/admin/problems/${id}`}>
                    {title}
                  </Link>
                  : {missing.join(", ")}
                </li>
              ))}
            </ul>
          </div>
        )}
        <button className="btn btn-sm self-end" onClick={onClose}>
          Done
        </button>
      </Dialog>
    );
  }
  return (
    <Dialog title="Upload questions" isWide onClose={onClose}>
      <p className="ws-muted text-sm">A JSON file with up to {MAX_IMPORTED} questions. Those with a title that is there already are left out.</p>
      <input type="file" accept=".json,application/json" className="file-input file-input-bordered file-input-sm" aria-label="File with questions" onChange={(e) => setFile(e.target.files?.[0])} />
      {can(user, "problem:publish") && (
        <label className="ws-check">
          <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
          Publish those that are complete. Otherwise they are drafts
        </label>
      )}
      <details>
        <summary className="cursor-pointer text-sm">What a file looks like</summary>
        <pre className="ws-block mt-2">{EXAMPLE}</pre>
      </details>
      <ErrorText>{error}</ErrorText>
      <button
        className="btn btn-primary btn-sm self-end"
        disabled={!file || isBusy}
        onClick={() =>
          run(async () => {
            setResult(await importQuestions({ questions: read(await file!.text()).questions, isPublished }));
            queryClient.invalidateQueries({ queryKey: ["admin", user?.id, "problems"] });
            queryClient.invalidateQueries({ queryKey: ["tags"] });
          })
        }
      >
        Upload
      </button>
    </Dialog>
  );
}

export default ImportQuestionsDialog;
