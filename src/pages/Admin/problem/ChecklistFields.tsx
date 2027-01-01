import { MAX_CHECKLIST } from "codedex-shared/contracts";

/** Points that users tick for themselves. */
function ChecklistFields({ title, hint, checklist, onChange }: { title: string; hint: string; checklist: string[]; onChange: (checklist: string[]) => void }) {
  return (
    <>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 font-medium">{title}</legend>
        <p className="ws-muted text-sm">{hint}</p>
        {checklist.map((text, i) => (
          <div key={i} className="flex items-center gap-3">
            <input className="input input-bordered input-sm flex-1" aria-label={`Point ${i + 1}`} maxLength={300} value={text} onChange={(e) => onChange(checklist.map((other, j) => (i === j ? e.target.value : other)))} />
            <button className="btn btn-sm" aria-label={`Remove point ${i + 1}`} onClick={() => onChange(checklist.filter((_, j) => j !== i))}>
              ×
            </button>
          </div>
        ))}
      </fieldset>
      <button className="btn btn-sm self-start" disabled={checklist.length >= MAX_CHECKLIST} onClick={() => onChange([...checklist, ""])}>
        Add a point
      </button>
    </>
  );
}

export default ChecklistFields;
