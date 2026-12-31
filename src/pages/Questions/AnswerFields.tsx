import { type Answer, MAX_ANSWER_LENGTH, type QuestionReview, type ShownQuestion } from "codedex-shared/contracts";
import { useId, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { formulas } from "../../utils/formulas";
import toImageUrl from "../../utils/imageUrl";
import parseNumber from "../../utils/parseNumber";

type AnswerFieldsProps = {
  question: ShownQuestion;
  value: Answer | null;
  /** Without it, the answer is only shown */
  onChange?: (answer: Answer | null) => void;
  /** Marks what is right */
  review?: QuestionReview;
};

const Text = ({ children }: { children: string }) => (
  <ReactMarkdown remarkPlugins={[remarkGfm]} components={formulas} urlTransform={toImageUrl}>
    {children}
  </ReactMarkdown>
);

/** Where users answer: options, a number, or text. */
function AnswerFields({ question, value, onChange, review }: AnswerFieldsProps) {
  const name = useId();
  if (question.type === "options") {
    const ids = value?.type === "options" ? value.ids : [];
    const choose = (id: string, isChosen: boolean) => {
      const next = question.hasSeveral ? (isChosen ? [...ids, id] : ids.filter((other) => other !== id)) : [id];
      onChange?.(next.length > 0 ? { type: "options", ids: next } : null);
    };
    return (
      <fieldset className="flex flex-col gap-2" disabled={!onChange}>
        <legend className="ws-muted mb-2 text-sm">{question.hasSeveral ? "Choose all that are right" : "Choose one"}</legend>
        {question.options.map(({ id, text }) => {
          const isChosen = ids.includes(id);
          const isRight = review?.rightIds?.includes(id);
          return (
            <label key={id} className={`answer-option ${review && isRight ? "is-right" : review && isChosen ? "is-wrong" : ""}`}>
              <input type={question.hasSeveral ? "checkbox" : "radio"} name={name} checked={isChosen} onChange={(e) => choose(id, e.target.checked)} />
              <span className="ws-statement min-w-0 flex-1">
                <Text>{text}</Text>
              </span>
              {review && (isRight || isChosen) && <span className="flex-none text-sm">{isRight ? (isChosen ? "Right, and yours" : "Right") : "Yours"}</span>}
            </label>
          );
        })}
      </fieldset>
    );
  }
  if (question.type === "number") {
    return (
      <div className="flex flex-col gap-2">
        <NumberField unit={question.unit} value={value?.type === "number" ? value.value : null} onChange={onChange} />
        {review?.number && (
          <p>
            Right is{" "}
            <b>
              {review.number.answer} {review.number.unit}
            </b>
            {review.number.tolerance > 0 && <span className="ws-muted"> (up to {review.number.tolerance} more or less is fine)</span>}
          </p>
        )}
      </div>
    );
  }
  const text = value?.type === "written" ? value.text : "";
  if (!onChange) return <div className="ws-block !max-h-none !font-sans">{text}</div>;
  return (
    <textarea
      className="ws-block ws-input !max-h-none min-h-72 !font-sans"
      aria-label="Your answer"
      placeholder="Write your answer. Then you see a model answer and a checklist."
      maxLength={MAX_ANSWER_LENGTH}
      value={text}
      onChange={(e) => onChange(e.target.value ? { type: "written", text: e.target.value } : null)}
    />
  );
}

/** Keeps what was typed, also while it isn't a number yet. */
function NumberField({ unit, value, onChange }: { unit: string; value: number | null; onChange?: AnswerFieldsProps["onChange"] }) {
  const [text, setText] = useState(value === null ? "" : String(value));
  const isWrong = text.trim() !== "" && parseNumber(text) === null;
  return (
    <>
      <label className="flex items-center gap-2">
        <span className="sr-only">Your answer</span>
        <input
          className="input input-bordered w-48 tabular-nums"
          inputMode="decimal"
          autoComplete="off"
          placeholder="A number"
          maxLength={40}
          disabled={!onChange}
          aria-invalid={isWrong}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const number = parseNumber(e.target.value);
            onChange?.(number === null ? null : { type: "number", value: number });
          }}
        />
        {unit}
      </label>
      {isWrong && <p className="ws-warn text-sm">Write a plain number, such as 7.5</p>}
    </>
  );
}

export default AnswerFields;
