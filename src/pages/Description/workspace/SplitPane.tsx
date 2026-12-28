import { KeyboardEvent, PointerEvent, ReactNode, useRef, useState } from "react";

import { readSaved, save } from "../../../utils/storage";

const MIN = 20;
const MAX = 80;
const limit = (percent: number) => Math.min(MAX, Math.max(MIN, percent));

type SplitPaneProps = {
  direction: "row" | "column";
  /** Where the position is saved */
  storageKey: string;
  /** Percentage for the first pane */
  initial: number;
  label: string;
  /** Shows just this pane. The other one is hidden, not removed, so nothing in it is lost. */
  only?: 0 | 1;
  children: [ReactNode, ReactNode];
};

/** Two panes with a handle between them: drag it, use the arrow keys, or double-click to reset. */
function SplitPane({ direction, storageKey, initial, label, only, children }: SplitPaneProps) {
  const container = useRef<HTMLDivElement>(null);
  const isRow = direction === "row";
  const [size, setSize] = useState(() => {
    const saved = readSaved(storageKey);
    return typeof saved === "number" ? limit(saved) : initial;
  });

  const change = (percent: number) => {
    setSize(limit(percent));
    save(storageKey, limit(percent));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    // All moves then go to the handle, even over the editor or outside the window
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId) || !container.current) return;
    const box = container.current.getBoundingClientRect();
    change(isRow ? ((e.clientX - box.left) / box.width) * 100 : ((e.clientY - box.top) / box.height) * 100);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -2, ArrowUp: -2, ArrowRight: 2, ArrowDown: 2 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    change(size + step);
  };

  return (
    <div ref={container} className={`ws-split ws-split-${direction}`}>
      <div className="ws-pane" hidden={only === 1} style={{ flexBasis: `${size}%` }}>
        {children[0]}
      </div>
      <div
        role="separator"
        hidden={only !== undefined}
        tabIndex={0}
        aria-label={label}
        aria-orientation={isRow ? "vertical" : "horizontal"}
        aria-valuenow={Math.round(size)}
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        className="ws-handle"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onDoubleClick={() => change(initial)}
        onKeyDown={onKeyDown}
      />
      <div className="ws-pane" hidden={only === 0} style={{ flexBasis: `${100 - size}%` }}>
        {children[1]}
      </div>
    </div>
  );
}

export default SplitPane;
