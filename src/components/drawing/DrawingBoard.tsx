import { lazy, Suspense } from "react";

// It is big, so it is only loaded where somebody draws. Its fonts come from here, or it would ask another server for them
const Board = lazy(() => {
  Object.assign(window, { EXCALIDRAW_ASSET_PATH: "/excalidraw/" });
  return import("./Board");
});

export type DrawingBoardProps = {
  /** The shapes, as JSON */
  value?: string;
  /** Without it, the drawing is only shown */
  onChange?: (drawing: string | undefined) => void;
};

function DrawingBoard(props: DrawingBoardProps) {
  return (
    <div className="drawing-board" role="group" aria-label={props.onChange ? "Drawing board" : "Drawing"}>
      <Suspense fallback={<p className="p-4">Loading…</p>}>
        <Board {...props} />
      </Suspense>
    </div>
  );
}

export default DrawingBoard;
