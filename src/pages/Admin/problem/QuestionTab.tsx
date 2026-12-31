import type { AdminProblem, Question } from "codedex-shared/contracts";
import { MAX_CHECKLIST, MAX_OPTIONS } from "codedex-shared/contracts";
import { useState } from "react";

import Statement from "../../../components/Statement";
import parseNumber from "../../../utils/parseNumber";
import type { DraftState } from "./useDraft";

type Of<Type extends Question["type"]> = Extract<Question, { type: Type }>;
type FormProps<Type extends Question["type"]> = { question: Of<Type>; onChange: (question: Of<Type>) => void };

const NEW: { options: Of<"options">; number: Of<"number"> } = {
  options: { type: "options", options: [{ text: "", isRight: true }, { text: "", isRight: false }], hasSeveral: false, isShuffled: true },
  number: { type: "number", tolerance: 0, unit: "" },
};

const without = <Item,>(items: Item[], index: number) => items.filter((_, i) => i !== index);

/** What users answer with, and what is right. */
function QuestionTab({ problem, draft: { content, change } }: { problem: AdminProblem; draft: DraftState }) {
  const { question } = content;
  const [other, setOther] = useState<Question | null>(null);
  if (!question) return null;
  const set = (question: Question) => change(() => ({ question }));
  if (question.type !== "written" && question.generator) {
    return (
      <div className="admin-form">
        <p>
          A program makes this question, with other numbers for each user and each day. It is <code>{question.generator}</code> in <code>src/generators</code> of the problem service. The statement and the explanation here are only an example.
        </p>
        <button className="btn btn-sm self-start" onClick={() => set({ ...question, generator: undefined })}>
          Turn it off, and use the example for everyone
        </button>
      </div>
    );
  }
  return (
    <div className="admin-form" key={`${problem.version}-${question.type}`}>
      {question.type !== "written" && (
        <label className="flex max-w-xs flex-col gap-1">
          <span className="font-medium">Users answer with</span>
          <select
            className="select select-bordered select-sm"
            value={question.type}
            onChange={(e) => {
              const type = e.target.value as "options" | "number";
              setOther(question); // switching back loses nothing
              set(other?.type === type ? other : NEW[type]);
            }}
          >
            <option value="options">Options</option>
            <option value="number">A number</option>
          </select>
        </label>
      )}
      {question.type === "options" && <Options question={question} onChange={set} />}
      {question.type === "number" && <NumberForm question={question} onChange={set} />}
      {question.type === "written" && <Checklist question={question} onChange={set} />}
    </div>
  );
}

function Options({ question, onChange }: FormProps<"options">) {
  const { options, hasSeveral } = question;
  const setOption = (index: number, changes: Partial<(typeof options)[number]>) => onChange({ ...question, options: options.map((option, i) => (i === index ? { ...option, ...changes } : option)) });
  const mark = (index: number, isRight: boolean) => (hasSeveral ? setOption(index, { isRight }) : onChange({ ...question, options: options.map((option, i) => ({ ...option, isRight: i === index })) }));
  return (
    <>
      <div className="flex flex-col gap-2">
        <label className="ws-check">
          <input
            type="checkbox"
            checked={hasSeveral}
            onChange={(e) => {
              const first = options.findIndex(({ isRight }) => isRight);
              onChange({ ...question, hasSeveral: e.target.checked, options: e.target.checked ? options : options.map((option, i) => ({ ...option, isRight: i === first })) });
            }}
          />
          Users can choose several. Only all of the right ones together are right
        </label>
        <label className="ws-check">
          <input type="checkbox" checked={question.isShuffled} onChange={(e) => onChange({ ...question, isShuffled: e.target.checked })} />
          Another order for each user. Turn it off if there is an option such as "none of these"
        </label>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-medium">Options, in Markdown</legend>
        {options.map(({ text, isRight }, i) => (
          <div key={i} className="admin-pair items-start">
            <div className="flex items-start gap-3">
              <input
                className={`${hasSeveral ? "checkbox checkbox-sm" : "radio radio-sm"} mt-2`}
                type={hasSeveral ? "checkbox" : "radio"}
                name="right"
                aria-label={`Option ${i + 1} is right`}
                checked={isRight}
                onChange={(e) => mark(i, e.target.checked)}
              />
              <textarea className="textarea textarea-bordered min-h-10 flex-1" rows={2} aria-label={`Option ${i + 1}`} maxLength={2000} value={text} onChange={(e) => setOption(i, { text: e.target.value })} />
              <button className="btn btn-sm" aria-label={`Remove option ${i + 1}`} onClick={() => onChange({ ...question, options: without(options, i) })}>
                ×
              </button>
            </div>
            <div className="min-w-0 pt-2" aria-label={`Preview of option ${i + 1}`}>
              {text.trim() && <Statement markdown={text} />}
            </div>
          </div>
        ))}
      </fieldset>
      <button className="btn btn-sm self-start" disabled={options.length >= MAX_OPTIONS} onClick={() => onChange({ ...question, options: [...options, { text: "", isRight: false }] })}>
        Add an option
      </button>
    </>
  );
}

function NumberForm({ question, onChange }: FormProps<"number">) {
  const [answer, setAnswer] = useState(question.answer === undefined ? "" : String(question.answer));
  const [tolerance, setTolerance] = useState(String(question.tolerance));
  const field = "input input-bordered input-sm";
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <label className="flex flex-col gap-1">
        <span className="font-medium">Right number</span>
        <input
          className={field}
          inputMode="decimal"
          aria-invalid={answer !== "" && parseNumber(answer) === null}
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value);
            onChange({ ...question, answer: parseNumber(e.target.value) ?? undefined });
          }}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">May be off by</span>
        <input
          className={field}
          inputMode="decimal"
          value={tolerance}
          onChange={(e) => {
            setTolerance(e.target.value);
            onChange({ ...question, tolerance: Math.max(parseNumber(e.target.value) ?? 0, 0) });
          }}
        />
        <span className="ws-muted text-xs">For rounded results and estimates</span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Unit</span>
        <input className={field} maxLength={30} value={question.unit} onChange={(e) => onChange({ ...question, unit: e.target.value })} />
        <span className="ws-muted text-xs">Shown after the field, such as km/h</span>
      </label>
    </div>
  );
}

function Checklist({ question, onChange }: FormProps<"written">) {
  const { checklist } = question;
  return (
    <>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-medium">What a good answer has</legend>
        <p className="ws-muted text-sm">Users tick these once they have sent their answer. Nobody else judges it.</p>
        {checklist.map((text, i) => (
          <div key={i} className="flex items-center gap-3">
            <input className="input input-bordered input-sm flex-1" aria-label={`Point ${i + 1}`} maxLength={300} value={text} onChange={(e) => onChange({ ...question, checklist: checklist.map((other, j) => (i === j ? e.target.value : other)) })} />
            <button className="btn btn-sm" aria-label={`Remove point ${i + 1}`} onClick={() => onChange({ ...question, checklist: without(checklist, i) })}>
              ×
            </button>
          </div>
        ))}
      </fieldset>
      <button className="btn btn-sm self-start" disabled={checklist.length >= MAX_CHECKLIST} onClick={() => onChange({ ...question, checklist: [...checklist, ""] })}>
        Add a point
      </button>
    </>
  );
}

export default QuestionTab;
