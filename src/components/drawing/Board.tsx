import "@excalidraw/excalidraw/index.css";

import { Excalidraw, getNonDeletedElements, getSceneVersion } from "@excalidraw/excalidraw";
import { MAX_DRAWING_LENGTH } from "codedex-shared/contracts";
import { type ComponentProps, useEffect, useRef, useState } from "react";

import { usePageTheme } from "../../hooks/useEditorSettings";
import type { DrawingBoardProps } from "./DrawingBoard";

type Shapes = Parameters<NonNullable<ComponentProps<typeof Excalidraw>["onChange"]>>[0];

const SAVE_AFTER_MS = 400;

function read(value: string | undefined): Shapes {
  try {
    const shapes: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(shapes) ? shapes : [];
  } catch {
    return [];
  }
}

function Board({ value, onChange }: DrawingBoardProps) {
  const { isDark } = usePageTheme();
  const [initial] = useState(() => ({ elements: read(value), scrollToContent: true }));
  const [isTooBig, setIsTooBig] = useState(false);
  const version = useRef<number | null>(null);
  const waiting = useRef<{ shapes: Shapes; timer: number } | null>(null);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  const keep = () => {
    if (!waiting.current) return;
    const shapes = getNonDeletedElements(waiting.current.shapes);
    window.clearTimeout(waiting.current.timer);
    waiting.current = null;
    const drawing = shapes.length > 0 ? JSON.stringify(shapes) : undefined;
    const fits = (drawing?.length ?? 0) <= MAX_DRAWING_LENGTH;
    setIsTooBig(!fits);
    if (fits) latest.current?.(drawing);
  };
  // The last lines, if the user goes on to another step at once
  useEffect(() => () => keep(), []);

  return (
    <>
      <Excalidraw
        initialData={initial}
        langCode="en"
        theme={isDark ? "dark" : "light"}
        viewModeEnabled={!onChange}
        aiEnabled={false}
        validateEmbeddable={false}
        UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, toggleTheme: false, export: false }, tools: { image: false } }}
        onChange={(shapes) => {
          // It also calls this when only the mouse moves
          const next = getSceneVersion(shapes);
          if (version.current === null || version.current === next) {
            version.current = next;
            return;
          }
          version.current = next;
          window.clearTimeout(waiting.current?.timer);
          waiting.current = { shapes, timer: window.setTimeout(keep, SAVE_AFTER_MS) };
        }}
      />
      {isTooBig && (
        <p role="alert" className="ws-bad drawing-note">
          This drawing is too big. What you drew last isn&apos;t saved.
        </p>
      )}
    </>
  );
}

export default Board;
