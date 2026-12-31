import { type ReactNode } from "react";
import { Link } from "react-router";

import type { ProblemQuery } from "../../api";
import Icon, { type IconName } from "../../components/Icon";

// eslint-disable-next-line react-refresh/only-export-components
export const ALL: ProblemQuery = { page: 1, search: "", difficulty: "", kind: "", tag: "", company: "", progress: "", bookmarked: "" };

export function Section({ title, more, children }: { title: string; more: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2>{title}</h2>
        <Link className="ws-muted text-sm hover:underline" to={more} aria-label={`${title}: show all`}>
          Show all
        </Link>
      </div>
      {children}
    </section>
  );
}

type TileProps = { tone: "green" | "blue" | "amber" | "violet"; icon: IconName; title: string; text: string; to: string };

/** A colorful card that leads somewhere. */
export function Tile({ tone, icon, title, text, to }: TileProps) {
  return (
    <Link className={`home-tile home-tile-${tone}`} to={to}>
      <Icon name={icon} />
      <b className="line-clamp-2">{title}</b>
      <span className="line-clamp-2 text-sm">{text}</span>
    </Link>
  );
}
