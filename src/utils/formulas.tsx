import { isValidElement, type ReactNode } from "react";
import type { Components } from "react-markdown";

import Chart from "../components/Chart";
import Formula from "../components/Formula";

const isSpecial = (node: ReactNode) => isValidElement<{ className?: string }>(node) && ["language-math", "language-chart"].includes(node.props.className ?? "");

/** For ReactMarkdown: ```math blocks are formulas in LaTeX, and so is `\(x\)` within a line. ```chart blocks are drawn. */
export const formulas: Components = {
  pre: ({ children }) => (isSpecial(children) ? <>{children}</> : <pre>{children}</pre>),
  code: ({ className, children }) => {
    const text = String(children ?? "");
    if (className === "language-math") return <Formula tex={text} isBlock />;
    if (className === "language-chart") return <Chart text={text} />;
    const inline = !className && text.match(/^\\\((.+)\\\)$/)?.[1];
    return inline ? <Formula tex={inline} isBlock={false} /> : <code className={className}>{children}</code>;
  },
};
