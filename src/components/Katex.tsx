import "katex/dist/katex.min.css";

import katex from "katex";

/** KaTeX escapes everything it doesn't know, and links or HTML in formulas are off. */
function Katex({ tex, isBlock }: { tex: string; isBlock: boolean }) {
  const html = katex.renderToString(tex, { displayMode: isBlock, throwOnError: false, strict: "ignore", maxSize: 20 });
  return isBlock ? <div className="ws-formula" dangerouslySetInnerHTML={{ __html: html }} /> : <span dangerouslySetInnerHTML={{ __html: html }} />;
}

export default Katex;
