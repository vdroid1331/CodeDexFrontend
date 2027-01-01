import type { ArticleSummary } from "codedex-shared/contracts";
import { Link } from "react-router";

import Icon from "../../components/Icon";

/** How much of something is done. Its numbers are next to it, for everyone. */
export const Progress = ({ done, total }: { done: number; total: number }) => (
  <span className="learn-bar" aria-hidden="true">
    <span style={{ width: `${total > 0 ? Math.min(100, (done / total) * 100) : 0}%` }} />
  </span>
);

export const DoneMark = ({ name }: { name: string }) => (
  <span className="ws-good" title={name}>
    <Icon name="solved" />
    <span className="sr-only">{name}</span>
  </span>
);

export function ArticleRows({ articles, withSummary }: { articles: ArticleSummary[]; withSummary?: boolean }) {
  return (
    <ul className="row-list">
      {articles.map(({ slug, title, summary, minutes, isRead }) => (
        <li key={slug}>
          <Link className="row-link" to={`/learn/${slug}`}>
            {isRead !== undefined && <span className="w-4">{isRead && <DoneMark name="Read" />}</span>}
            <span className="min-w-0 flex-1">
              {title}
              {withSummary && <span className="ws-muted block text-sm">{summary}</span>}
            </span>
            <span className="ws-muted whitespace-nowrap text-sm">{minutes} min</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
