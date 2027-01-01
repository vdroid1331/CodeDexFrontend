import { useRef, useState } from "react";

import errorMessage from "../utils/errorMessage";
import withCode from "../utils/withCode";

type ChecklistProps = {
  title: string;
  /** What to say about it, above the points */
  hint?: string;
  points: string[];
  /** The numbers of those that are ticked at first */
  ticked: number[];
  onSave: (ticked: number[]) => Promise<unknown>;
};

/** Points that users tick for themselves. Saves each tick at once. */
function Checklist({ title, hint, points, ticked: saved, onSave }: ChecklistProps) {
  const [ticked, setTicked] = useState(saved);
  const [error, setError] = useState("");
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const toggle = (index: number) => {
    const next = ticked.includes(index) ? ticked.filter((other) => other !== index) : [...ticked, index].sort((a, b) => a - b);
    setTicked(next);
    // One after the other, so that the last one stays
    saving.current = saving.current.then(async () => {
      try {
        await onSave(next);
        setError("");
      } catch (error) {
        setError(errorMessage(error));
      }
    });
  };
  return (
    <section aria-label="Checklist">
      <h2>{title}</h2>
      {hint && <p className="ws-muted mt-1 text-sm">{hint}</p>}
      <p className="ws-muted mb-3 text-sm">
        Only you see this. {ticked.length} of {points.length} ticked
      </p>
      <ul className="flex flex-col gap-2">
        {points.map((text, i) => (
          <li key={i}>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="checkbox checkbox-sm mt-0.5" checked={ticked.includes(i)} onChange={() => toggle(i)} />
              <span>{withCode(text)}</span>
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="ws-bad mt-2 text-sm">
          Not saved: {error}
        </p>
      )}
    </section>
  );
}

export default Checklist;
