import { isValidElement, type ReactNode } from "react";
import type { Components } from "react-markdown";

import Formula from "../components/Formula";

const isFormula = (node: ReactNode) => isValidElement<{ className?: string }>(node) && node.props.className === "language-math";

/** For ReactMarkdown: ```math blocks are formulas in LaTeX, and so is `\(x\)` within a line. */
export const formulas: Components = {
  pre: ({ children }) => (isFormula(children) ? <>{children}</> : <pre>{children}</pre>),
  code: ({ className, children }) => {
    const text = String(children ?? "");
    if (className === "language-math") return <Formula tex={text} isBlock />;
    const inline = !className && text.match(/^\\\((.+)\\\)$/)?.[1];
    return inline ? <Formula tex={inline} isBlock={false} /> : <code className={className}>{children}</code>;
  },
};
