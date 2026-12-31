import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { formulas } from "../utils/formulas";

const components: Components = {
  ...formulas,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="nofollow ugc noopener noreferrer">
      {children}
    </a>
  ),
  // Loading pictures from anywhere would tell their owner who reads this
  img: ({ src, alt }) => <span className="ws-muted">[Image{alt && `: ${alt}`}, {src}]</span>,
};

/** Markdown that a user wrote. ReactMarkdown shows HTML as text and drops javascript: links. */
function UserText({ markdown }: { markdown: string }) {
  return (
    <div className="ws-statement">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{markdown}</ReactMarkdown>
    </div>
  );
}

export default UserText;
