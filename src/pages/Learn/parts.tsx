import type { ArticleSummary, ProjectSummary } from "codedex-shared/contracts";
import { Link } from "react-router";

import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import { plural } from "../../utils/format";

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

export function ProjectCards({ projects }: { projects: ProjectSummary[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {projects.map(({ kind, slug, title, summary, track, level, hours, milestones, done }) => (
        <li key={slug} className="min-w-0">
          <Link className="learn-card" to={`/projects/${slug}`}>
            <span className="ws-muted flex items-center justify-between gap-2 text-xs">
              {track}
              {kind === "browser" && " · In the browser"}
              {kind === "sandbox" && " · In the sandbox"}
              <DifficultyChip difficulty={level} />
            </span>
            <b className="text-base leading-snug">{title}</b>
            <span className="ws-muted line-clamp-3 text-sm">{summary}</span>
            <span className="ws-muted mt-auto pt-2 text-xs">
              About {hours} hours · {done ? `${done} of ${plural(milestones, "milestone")} done` : plural(milestones, "milestone")}
            </span>
            {done !== undefined && done > 0 && <Progress done={done} total={milestones} />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
