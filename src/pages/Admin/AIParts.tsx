import type { ReactNode } from "react";

import { AINote } from "../../components/AIFeedback";
import type useAIFeedback from "../../hooks/useAIFeedback";
import { ErrorText } from "./parts";
import type { Suggestion } from "./suggestions";

type AI = ReturnType<typeof useAIFeedback>;

/** The button that asks, with who gets to see what, and what went wrong the last time. */
export function AskButton({ ai: { allowance, feedback, error, isBusy }, sends, isMain, disabled, onAsk, children }: { ai: AI; sends: string; isMain?: boolean; disabled?: boolean; onAsk: () => void; children: ReactNode }) {
  if (!allowance) return null;
  return (
    <div>
      <button type="button" className={`btn btn-sm ${isMain ? "btn-primary" : ""}`} disabled={disabled || isBusy || allowance.left === 0} onClick={onAsk}>
        {children}
      </button>
      <ErrorText>{error || feedback?.message || ""}</ErrorText>
      <AINote allowance={allowance} what={sends} />
    </div>
  );
}

/** Code that makes tests. Nothing of it runs before a person has chosen it. */
export function Suggestions({ items, onChange }: { items: Suggestion[]; onChange: (items: Suggestion[]) => void }) {
  const change = (at: number, changes: Partial<Suggestion>) => onChange(items.map((item, i) => (i === at ? { ...item, ...changes } : item)));
  return (
    <ul className="flex flex-col gap-3" aria-label="Suggested tests">
      {items.map(({ purpose, code, isSample, isChosen }, i) => (
        <li key={i}>
          <div className="flex items-center gap-4">
            <label className="ws-check mr-auto !text-inherit">
              <input type="checkbox" className="checkbox checkbox-sm" checked={isChosen} onChange={(e) => change(i, { isChosen: e.target.checked })} />
              {purpose}
            </label>
            <label className="ws-check shrink-0 text-sm">
              <input type="checkbox" checked={isSample} disabled={!isChosen} onChange={(e) => change(i, { isSample: e.target.checked })} aria-label={`Sample: ${purpose}`} />
              Sample
            </label>
          </div>
          <textarea
            className="textarea textarea-bordered admin-mono mt-1 w-full"
            rows={Math.min(code.split("\n").length, 8)}
            maxLength={5000}
            spellCheck={false}
            aria-label={`Code for: ${purpose}`}
            value={code}
            onChange={(e) => change(i, { code: e.target.value })}
          />
        </li>
      ))}
    </ul>
  );
}
