import { type Answer, MAX_ANSWER_LENGTH, type QuestionReview, type ShownQuestion } from "codedex-shared/contracts";
import { useId } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { formulas } from "../../utils/formulas";
import toImageUrl from "../../utils/imageUrl";
import DesignFields from "./DesignFields";
import NumberField from "./NumberField";
import PageAnswer from "./PageAnswer";

type AnswerFieldsProps = {
  question: ShownQuestion;
  value: Answer | null;
  /** Without it, the answer is only shown */
  onChange?: (answer: Answer | null) => void;
  /** Marks what is right */
  review?: QuestionReview;
  /** Of a design: which estimates are close enough */
  results?: (boolean | null)[];
};

const Text = ({ children }: { children: string }) => (
  <ReactMarkdown remarkPlugins={[remarkGfm]} components={formulas} urlTransform={toImageUrl}>
    {children}
  </ReactMarkdown>
);

/** Where users answer: options, a number, text, or the steps of a design. */
function AnswerFields({ question, value, onChange, review, results }: AnswerFieldsProps) {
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
        <NumberField unit={question.unit} value={value?.type === "number" ? value.value : null} onChange={onChange && ((number) => onChange(number === null ? null : { type: "number", value: number }))} />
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
  if (question.type === "design") return value?.type === "design" ? <DesignFields question={question} value={value} onChange={onChange} review={review} results={results} /> : null;
  if (question.type === "page") return value?.type === "page" ? <PageAnswer tests={question.tests} answer={value} solution={review?.solution} /> : null;
  const text = value?.type === "written" ? value.text : "";
  if (!onChange) return <div className="ws-block !max-h-none !font-sans">{text}</div>;
  return (
    <textarea
      className="ws-block ws-input !max-h-none !min-h-72 !font-sans"
      aria-label="Your answer"
      placeholder="Write your answer. Then you see a model answer and a checklist."
      maxLength={MAX_ANSWER_LENGTH}
      value={text}
      onChange={(e) => onChange(e.target.value ? { type: "written", text: e.target.value } : null)}
    />
  );
}

export default AnswerFields;
