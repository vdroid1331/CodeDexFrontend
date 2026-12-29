import { type Signature, signatureSchema, SORTABLE_TYPES, VALUE_TYPES, type ValueType } from "codedex-shared/contracts";
import { useState } from "react";

import { generateCode } from "../../../api/admin";
import { plural } from "../../../utils/format";
import { ConfirmDialog, ErrorText } from "../parts";
import type { DraftState } from "./useDraft";

const EMPTY: Signature = { name: "", params: [{ name: "", type: "int[]" }], returns: "int", sortAnswer: false };
const MAX_PARAMS = 10;

function TypeSelect({ label, value, onChange }: { label: string; value: ValueType; onChange: (value: ValueType) => void }) {
  return (
    <select className="select select-bordered select-sm" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as ValueType)}>
      {VALUE_TYPES.map((type) => (
        <option key={type}>{type}</option>
      ))}
    </select>
  );
}

/** The method that users write. The code of each language can be made from it. */
function SignatureForm({ draft }: { draft: DraftState }) {
  const { content, change } = draft;
  const saved = content.signature;
  // Only what is complete goes into the draft, so that the rest can always be saved
  const [unfinished, setUnfinished] = useState<Signature | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const signature = unfinished ?? saved ?? EMPTY;
  const { name, params, returns, sortAnswer } = signature;
  const problem = unfinished && signatureSchema.safeParse(unfinished).error?.issues[0].message;
  const languages = content.codeStubs.length;

  const edit = (changes: Partial<Signature>) => {
    const next = { ...signature, ...changes };
    if (!SORTABLE_TYPES.includes(next.returns)) next.sortAnswer = false;
    const { success, data } = signatureSchema.safeParse(next);
    setUnfinished(success ? null : next);
    if (success) change(() => ({ signature: data }));
  };
  const editParam = (index: number, changes: Partial<Signature["params"][number]>) => edit({ params: params.map((param, i) => (i === index ? { ...param, ...changes } : param)) });

  const makeAgain = async () => {
    if (!saved) return;
    const made = await generateCode(saved);
    change(({ codeStubs }) => ({ codeStubs: codeStubs.map((stub) => made.find(({ language }) => language === stub.language) ?? stub) }));
  };

  return (
    <section className="flex flex-col gap-3" aria-label="Method">
      <h2>The method that users write</h2>
      <p className="ws-muted text-sm">The code that reads the input, calls the method and prints its answer can be made from this, in every language.</p>
      <div className="flex flex-wrap items-center gap-2">
        <input className="input input-bordered input-sm w-52" aria-label="Name of the method" placeholder="Name, such as twoSum" value={name} onChange={(e) => edit({ name: e.target.value })} />
        <div className="flex items-center gap-2">
          <span className="ws-muted text-sm">returns</span>
          <TypeSelect label="Type of the answer" value={returns} onChange={(returns) => edit({ returns })} />
        </div>
        {SORTABLE_TYPES.includes(returns) && (
          <label className="ws-check text-sm">
            <input type="checkbox" className="checkbox checkbox-sm" checked={sortAnswer} onChange={(e) => edit({ sortAnswer: e.target.checked })} />
            Sort it, because any order is right
          </label>
        )}
      </div>
      <ul className="flex flex-col gap-2">
        {params.map((param, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2">
            <input className="input input-bordered input-sm w-52" aria-label={`Name of parameter ${i + 1}`} placeholder={`Parameter ${i + 1}, such as nums`} value={param.name} onChange={(e) => editParam(i, { name: e.target.value })} />
            <TypeSelect label={`Type of parameter ${i + 1}`} value={param.type} onChange={(type) => editParam(i, { type })} />
            {params.length > 1 && (
              <button className="btn btn-ghost btn-sm" aria-label={`Remove parameter ${i + 1}`} onClick={() => edit({ params: params.filter((_, other) => other !== i) })}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-sm" disabled={params.length >= MAX_PARAMS} onClick={() => edit({ params: [...params, { name: "", type: "int" }] })}>
          Add a parameter
        </button>
        {languages > 0 && (
          <button className="btn btn-sm" disabled={!saved || unfinished !== null} onClick={() => setIsAsking(true)}>
            Make the code again
          </button>
        )}
      </div>
      <ErrorText>{problem ? `Not finished: ${problem}` : ""}</ErrorText>
      {isAsking && (
        <ConfirmDialog title="Make the code again" confirm="Make it again" onConfirm={makeAgain} onClose={() => setIsAsking(false)}>
          <p>This replaces what users start with, and what is before and after the solution, in {plural(languages, "language")}. Your reference solutions stay as they are.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}

export default SignatureForm;
