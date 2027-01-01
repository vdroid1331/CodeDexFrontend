import { lazy, Suspense } from "react";

// Large, so only pages with diagrams load it
const Mermaid = lazy(() => import("./Mermaid"));

/** A ```mermaid block. Until it is drawn, and if it can't be, the text is shown. */
function Diagram({ text }: { text: string }) {
  return (
    <Suspense fallback={<pre>{text}</pre>}>
      <Mermaid text={text} />
    </Suspense>
  );
}

export default Diagram;
