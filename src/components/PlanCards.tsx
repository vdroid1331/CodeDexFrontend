import type { ProblemListSummary } from "codedex-shared/contracts";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { coverOf } from "../constants/plans";
import { plural } from "../utils/format";
import Icon from "./Icon";

/** The title is next to it, so it has no text of its own. */
export const PlanCover = ({ title, className = "" }: { title: string; className?: string }) => <img className={`plan-cover ${className}`} src={coverOf(title)} alt="" width={320} height={200} />;

/** A large card with its picture above the words. */
export function FeaturedCard({ list: { id, title, description, count } }: { list: ProblemListSummary }) {
  return (
    <Link className="plan-card plan-featured" to={`/lists/${id}`}>
      <PlanCover title={title} />
      <span className="flex flex-1 flex-col gap-1 p-4">
        <b className="text-base leading-tight">{title}</b>
        <span className="ws-muted line-clamp-2 text-sm">{description}</span>
        <span className="ws-muted mt-auto pt-2 text-xs">{plural(count, "problem")}</span>
      </span>
    </Link>
  );
}

/** `isSmall`: for narrow columns, without the description. */
export function PlanCard({ list: { id, title, description, count }, note, isSmall }: { list: ProblemListSummary; note?: string; isSmall?: boolean }) {
  return (
    <Link className="plan-card" to={`/lists/${id}`}>
      <PlanCover title={title} />
      <span className="min-w-0 flex-1">
        <b className="line-clamp-2 leading-snug">{title}</b>
        {description && !isSmall && <span className="ws-muted line-clamp-2 text-sm">{description}</span>}
        <span className="ws-muted mt-1 block truncate text-xs">{[plural(count, "problem"), note].filter(Boolean).join(" · ")}</span>
      </span>
    </Link>
  );
}

/** Cards in a row that can be moved with a finger, the keyboard or the arrows. Each child is one card. */
export function Carousel({ title, children }: { title: string; children: ReactNode[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ isAtStart: true, isAtEnd: true });
  useEffect(() => {
    const element = row.current;
    if (!element) return;
    const update = () => setEnds({ isAtStart: element.scrollLeft < 2, isAtEnd: element.scrollLeft + element.clientWidth > element.scrollWidth - 2 });
    const observer = new ResizeObserver(update); // also calls it at the start
    observer.observe(element);
    element.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", update);
    };
  }, [children.length]);
  const move = (direction: 1 | -1) => row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.8 });

  return (
    <section aria-label={title}>
      <div className="mb-3 flex items-center gap-1">
        <h2 className="mr-auto">{title}</h2>
        {!(ends.isAtStart && ends.isAtEnd) && (
          <>
            <button className="ws-icon-button" aria-label="Back" disabled={ends.isAtStart} onClick={() => move(-1)}>
              <Icon name="back" />
            </button>
            <button className="ws-icon-button" aria-label="Further" disabled={ends.isAtEnd} onClick={() => move(1)}>
              <Icon name="next" />
            </button>
          </>
        )}
      </div>
      <ul className="carousel-row" ref={row}>
        {children.map((child, i) => (
          <li key={i}>{child}</li>
        ))}
      </ul>
    </section>
  );
}
