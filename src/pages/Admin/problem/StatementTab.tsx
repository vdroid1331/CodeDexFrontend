import type { Difficulty, ProblemContent, ProblemKind } from "codedex-shared/contracts";
import { useState } from "react";

import Statement from "../../../components/Statement";
import { DIFFICULTIES } from "../../../constants/Difficulties";
import ChecklistFields from "./ChecklistFields";
import type { DraftState } from "./useDraft";

/** `one` is what a single one is called. */
function Tags({ name, one, hint, tags, onChange }: { name: string; one: string; hint?: string; tags: string[]; onChange: (tags: string[]) => void }) {
  const [text, setText] = useState("");
  const add = () => {
    const added = text.split(",").map((tag) => tag.trim()).filter(Boolean);
    if (added.length > 0) onChange([...new Set([...tags, ...added])]);
    setText("");
  };
  return (
    <div>
      <label className="flex flex-col gap-1">
        <span className="font-medium">{name}</span>
        <input
          className="input input-bordered input-sm"
          placeholder={`Type a ${one} and press Enter`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            add();
          }}
        />
        {hint && <span className="ws-muted text-xs">{hint}</span>}
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <button key={tag} className="ws-chip" aria-label={`Remove the ${one} ${tag}`} onClick={() => onChange(tags.filter((other) => other !== tag))}>
            {tag} ×
          </button>
        ))}
      </div>
    </div>
  );
}

function Markdown({ label, hint, value, onChange }: { label: string; hint: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="admin-pair">
      <label className="flex flex-col gap-1">
        <span className="font-medium">{label}</span>
        <span className="ws-muted text-sm">{hint}</span>
        <textarea className="textarea textarea-bordered min-h-[420px] flex-1" maxLength={100000} value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
      <section className="flex flex-col gap-1" aria-label={`Preview of the ${label.toLowerCase()}`}>
        <p className="font-medium">Preview</p>
        <p className="ws-muted text-sm">As users will see it</p>
        <div className="card-box max-h-[700px] min-h-[420px] overflow-auto">{value.trim() ? <Statement markdown={value} /> : <p className="ws-muted">Nothing yet</p>}</div>
      </section>
    </div>
  );
}

const EDITORIALS: Record<ProblemKind, { label: string; hint: string }> = {
  code: { label: "Editorial", hint: "How to solve it. Everyone can read it, so it can stay empty" },
  choice: { label: "Explanation", hint: "Why the answer is right. Users see it once they have answered" },
  page: { label: "Explanation", hint: "Why the solution is written like that. Users see it together with the solution, once they have looked at it" },
  written: { label: "Model answer", hint: "Users compare theirs with it, once they have sent it" },
};

function StatementTab({ draft: { content, change } }: { draft: DraftState }) {
  const set = (changes: Partial<ProblemContent>) => change(() => changes);
  return (
    <div className="admin-form">
      <div className="admin-pair">
        <label className="flex flex-col gap-1">
          <span className="font-medium">Title</span>
          <input className="input input-bordered input-sm" maxLength={200} value={content.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Name in the address</span>
          <input className="input input-bordered input-sm admin-mono" maxLength={200} value={content.slug} onChange={(e) => set({ slug: e.target.value })} />
          <span className="ws-muted text-xs">/problems/{content.slug}</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Difficulty</span>
          <select className="select select-bordered select-sm" value={content.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })}>
            {DIFFICULTIES.map(({ value, name }) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <Tags name="Tags" one="tag" tags={content.tags} onChange={(tags) => set({ tags })} />
        <Tags name="Companies" one="company" hint="Who asks it in interviews. Shown to users with premium" tags={content.companies} onChange={(companies) => set({ companies })} />
      </div>
      <Markdown label={content.kind === "code" ? "Statement" : "Question"} hint={content.kind === "code" ? "Markdown, with examples and constraints" : "Markdown"} value={content.description} onChange={(description) => set({ description })} />
      <Markdown {...EDITORIALS[content.kind]} value={content.editorial} onChange={(editorial) => set({ editorial })} />
      {content.kind === "code" && (
        <ChecklistFields title="Checklist" hint="For problems about design: what good code has here, and tests can't see. Users tick it below the editorial. It can stay empty." checklist={content.checklist} onChange={(checklist) => set({ checklist })} />
      )}
    </div>
  );
}

export default StatementTab;
