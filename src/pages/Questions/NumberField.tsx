import { useState } from "react";

import parseNumber from "../../utils/parseNumber";

/** Keeps what was typed, also while it isn't a number yet. */
function NumberField({ label = "Your answer", unit, value, onChange }: { label?: string; unit: string; value: number | null; onChange?: (value: number | null) => void }) {
  const [text, setText] = useState(value === null ? "" : String(value));
  const isWrong = text.trim() !== "" && parseNumber(text) === null;
  return (
    <>
      <label className="flex items-center gap-2">
        <span className="sr-only">{label}</span>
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
            onChange?.(number);
          }}
        />
        {unit}
      </label>
      {isWrong && <p className="ws-warn text-sm">Write a plain number, such as 7.5</p>}
    </>
  );
}

export default NumberField;
