import { DESIGN_STEP_NAMES, DESIGN_STEPS, type DesignAnswer, type DesignStep, MAX_STEP_LENGTH, type QuestionReview, type ShownQuestion } from "codedex-shared/contracts";
import { useState } from "react";

import DrawingBoard from "../../components/drawing/DrawingBoard";
import NumberField from "./NumberField";

const HINTS: Record<DesignStep, string> = {
  requirements: "What must it do, and what will you leave out? How many people use it, how fast does it have to answer, and what may never happen?",
  estimates: "Calculate with round numbers: a day has about 100,000 seconds. Being close is enough.",
  api: "The few requests that matter, with what they take and what they return.",
  data: "What is stored, in which kind of store, and by what it is looked up.",
  drawing: "Double-click a shape to write in it. Draw arrows from shape to shape, so that they stay connected.",
  deepDives: "Take the one or two hardest parts. What exactly happens, step by step, also when something fails or two things happen at once?",
  tradeOffs: "What did you decide against, and why? What breaks first if it grows ten times as big?",
};

type TextStep = keyof DesignAnswer["texts"];
const isText = (step: DesignStep): step is TextStep => step !== "estimates" && step !== "drawing";

type DesignFieldsProps = {
  question: Extract<ShownQuestion, { type: "design" }>;
  value: DesignAnswer;
  /** Without it, the answer is only shown */
  onChange?: (answer: DesignAnswer) => void;
  review?: QuestionReview;
  /** Which estimates are close enough */
  results?: (boolean | null)[];
};

/** A system design, one step after the other. Afterwards, all steps with an answer are shown together. */
function DesignFields({ question, value, onChange, review, results }: DesignFieldsProps) {
  const steps = DESIGN_STEPS.filter((step) => step !== "estimates" || question.estimates.length > 0);
  const [step, setStep] = useState<DesignStep>(steps[0]);
  const isDone = (step: DesignStep) => (step === "drawing" ? Boolean(value.drawing) : step === "estimates" ? value.estimates.some((number) => number !== null) : Boolean(value.texts[step]?.trim()));

  const estimates = (
    <ol className="flex flex-col gap-4">
      {question.estimates.map(({ text, unit }, i) => {
        const right = review?.estimates?.[i];
        return (
          <li key={i} className="flex flex-col gap-2">
            <p id={`estimate-${i}`}>{text}</p>
            <NumberField
              label={`Estimate ${i + 1}`}
              unit={unit}
              value={value.estimates[i] ?? null}
              onChange={onChange && ((number) => onChange({ ...value, estimates: question.estimates.map((_, j) => (i === j ? number : (value.estimates[j] ?? null))) }))}
            />
            {right && (
              <p className="text-sm">
                {results?.[i] !== null && results?.[i] !== undefined && <b className={results[i] ? "ws-good" : "ws-bad"}>{results[i] ? "Close enough. " : "Not close. "}</b>}
                About{" "}
                <b>
                  {right.answer.toLocaleString("en-US")} {unit}
                </b>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );

  if (!onChange) {
    return (
      <div className="flex flex-col gap-5">
        {steps
          .filter((step) => isDone(step) || (step === "estimates" && review))
          .map((step) => (
            <section key={step} aria-label={`Your ${DESIGN_STEP_NAMES[step]}`}>
              <h3 className="ws-label">{DESIGN_STEP_NAMES[step]}</h3>
              {isText(step) ? <div className="ws-block !max-h-none !font-sans">{value.texts[step]}</div> : step === "drawing" ? <DrawingBoard value={value.drawing} /> : estimates}
            </section>
          ))}
      </div>
    );
  }

  const index = steps.indexOf(step);
  return (
    <div className="flex flex-col gap-4">
      <ol className="design-steps" aria-label="Steps">
        {steps.map((other, i) => (
          <li key={other}>
            <button type="button" className={`design-step ${isDone(other) ? "is-done" : ""}`} aria-current={other === step ? "step" : undefined} onClick={() => setStep(other)}>
              <span aria-hidden="true">{i + 1}</span>
              {DESIGN_STEP_NAMES[other]}
              {isDone(other) && <span className="sr-only">, has an answer</span>}
            </button>
          </li>
        ))}
      </ol>
      <p className="ws-muted text-sm">{HINTS[step]}</p>
      {isText(step) ? (
        <textarea
          key={step}
          className="ws-block ws-input !max-h-none !min-h-56 !font-sans"
          aria-label={DESIGN_STEP_NAMES[step]}
          maxLength={MAX_STEP_LENGTH}
          value={value.texts[step] ?? ""}
          onChange={(e) => onChange({ ...value, texts: { ...value.texts, [step]: e.target.value || undefined } })}
        />
      ) : step === "drawing" ? (
        <DrawingBoard value={value.drawing} onChange={(drawing) => onChange({ ...value, drawing })} />
      ) : (
        estimates
      )}
      <div className="flex gap-3">
        {index > 0 && (
          <button type="button" className="btn btn-sm" onClick={() => setStep(steps[index - 1])}>
            Back
          </button>
        )}
        {index < steps.length - 1 && (
          <button type="button" className="btn btn-sm" onClick={() => setStep(steps[index + 1])}>
            Next: {DESIGN_STEP_NAMES[steps[index + 1]]}
          </button>
        )}
      </div>
    </div>
  );
}

export default DesignFields;
