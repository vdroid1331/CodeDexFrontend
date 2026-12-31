import { lazy, Suspense } from "react";

// Only pages with formulas load it
const Katex = lazy(() => import("./Katex"));

/** A formula in LaTeX. */
function Formula(props: { tex: string; isBlock: boolean }) {
  return (
    <Suspense fallback={<code>{props.tex}</code>}>
      <Katex {...props} />
    </Suspense>
  );
}

export default Formula;
