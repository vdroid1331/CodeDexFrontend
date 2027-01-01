import type { AdminProblem, Question } from "codedex-shared/contracts";
import { MAX_ESTIMATES, MAX_OPTIONS } from "codedex-shared/contracts";
import { useState } from "react";

import Statement from "../../../components/Statement";
import parseNumber from "../../../utils/parseNumber";
import ChecklistFields from "./ChecklistFields";
import PageFields from "./PageFields";
import type { DraftState } from "./useDraft";

type Of<Type extends Question["type"]> = Extract<Question, { type: Type }>;
type FormProps<Type extends Question["type"]> = { question: Of<Type>; onChange: (question: Of<Type>) => void };

const NEW: { [Type in Question["type"]]: Of<Type> } = {
  options: { type: "options", options: [{ text: "", isRight: true }, { text: "", isRight: false }], hasSeveral: false, isShuffled: true },
  number: { type: "number", tolerance: 0, unit: "" },
  written: { type: "written", checklist: [] },
  design: { type: "design", estimates: [], checklist: [] },
  page: { type: "page", library: "none", files: { html: "", css: "", js: "" }, solution: { html: "", css: "", js: "" }, setup: "", tests: [] },
};
/** What an author can switch between. */
const TYPES: { name: string; type: Question["type"] }[][] = [
  [
    { type: "options", name: "Options" },
    { type: "number", name: "A number" },
  ],
  [
    { type: "written", name: "One text" },
    { type: "design", name: "The steps of a system design" },
  ],
];

const without = <Item,>(items: Item[], index: number) => items.filter((_, i) => i !== index);

/** What users answer with, and what is right. */
function QuestionTab({ problem, draft: { content, change } }: { problem: AdminProblem; draft: DraftState }) {
  const { question } = content;
  const [other, setOther] = useState<Question | null>(null);
  if (!question) return null;
  const set = (question: Question) => change(() => ({ question }));
  if (question.type === "page") {
    return (
      <div className="admin-form" key={problem.version}>
        <PageFields problemId={problem.id} question={question} onChange={set} />
      </div>
    );
  }
  if ("generator" in question && question.generator) {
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
      <label className="flex max-w-xs flex-col gap-1">
        <span className="font-medium">Users answer with</span>
        <select
          className="select select-bordered select-sm"
          value={question.type}
          onChange={(e) => {
            const type = e.target.value as Question["type"];
            setOther(question); // switching back loses nothing
            const next = other?.type === type ? other : NEW[type];
            set("checklist" in next && "checklist" in question ? { ...next, checklist: question.checklist } : next);
          }}
        >
          {TYPES.find((types) => types.some(({ type }) => type === question.type))!.map(({ type, name }) => (
            <option key={type} value={type}>
              {name}
            </option>
          ))}
        </select>
      </label>
      {question.type === "options" && <Options question={question} onChange={set} />}
      {question.type === "number" && <NumberForm question={question} onChange={set} />}
      {question.type === "design" && <Estimates question={question} onChange={set} />}
      {"checklist" in question && <ChecklistFields title="What a good answer has" hint="Users tick these once they have sent their answer. Nobody else judges it." checklist={question.checklist} onChange={(checklist) => set({ ...question, checklist })} />}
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

/** What can be calculated from the description, each with one number. */
function Estimates({ question, onChange }: FormProps<"design">) {
  const { estimates } = question;
  const setEstimate = (index: number, changes: Partial<(typeof estimates)[number]>) => onChange({ ...question, estimates: estimates.map((estimate, i) => (i === index ? { ...estimate, ...changes } : estimate)) });
  return (
    <>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 font-medium">Estimates</legend>
        <p className="ws-muted text-sm">Each asks for one number that follows from the description. Let it be off by about as much as round numbers are.</p>
        {estimates.map((estimate, i) => (
          <div key={i} role="group" aria-label={`Estimate ${i + 1}`} className="flex flex-col gap-3 border-b border-[var(--line)] pb-4">
            <div className="flex items-center gap-3">
              <input className="input input-bordered input-sm flex-1" aria-label={`What estimate ${i + 1} asks for`} maxLength={500} value={estimate.text} onChange={(e) => setEstimate(i, { text: e.target.value })} />
              <button className="btn btn-sm" aria-label={`Remove estimate ${i + 1}`} onClick={() => onChange({ ...question, estimates: without(estimates, i) })}>
                ×
              </button>
            </div>
            <NumberForm question={estimate} onChange={(changes) => setEstimate(i, changes)} />
          </div>
        ))}
      </fieldset>
      <button className="btn btn-sm self-start" disabled={estimates.length >= MAX_ESTIMATES} onClick={() => onChange({ ...question, estimates: [...estimates, { text: "", tolerance: 0, unit: "" }] })}>
        Add an estimate
      </button>
    </>
  );
}

function NumberForm<Asked extends Pick<Of<"number">, "answer" | "tolerance" | "unit">>({ question, onChange }: { question: Asked; onChange: (question: Asked) => void }) {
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

export default QuestionTab;
