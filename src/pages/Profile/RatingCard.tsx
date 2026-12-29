import { useQuery } from "@tanstack/react-query";
import type { UserRating } from "codedex-shared/contracts";
import { type PointerEvent, useState } from "react";
import { Link } from "react-router";

import { ratingChangesQuery, ratingQuery } from "../../api/contests";
import Pagination from "../../components/Pagination";
import { fullTime, plural, signed, toneOfChange } from "../../utils/format";

const WIDTH = 600;
const HEIGHT = 160;
const ROOM = 12;

/** The rating after each of the last contests. The table below has the same numbers. */
function Chart({ points }: { points: UserRating["points"] }) {
  const [shown, setShown] = useState<number | null>(null);
  const ratings = points.map(({ rating }) => rating);
  // At least 100 from bottom to top, or tiny changes would look big
  const middle = (Math.min(...ratings) + Math.max(...ratings)) / 2;
  const half = Math.max((Math.max(...ratings) - Math.min(...ratings)) / 2, 50);
  const xOf = (index: number) => ROOM + (index / Math.max(points.length - 1, 1)) * (WIDTH - 2 * ROOM);
  const yOf = (rating: number) => HEIGHT - ROOM - ((rating - middle + half) / (2 * half)) * (HEIGHT - 2 * ROOM);
  const lines = [middle + half, middle, middle - half].map(Math.round);
  const current = points[shown ?? points.length - 1];

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * WIDTH;
    setShown(Math.min(Math.max(Math.round(((x - ROOM) / (WIDTH - 2 * ROOM)) * (points.length - 1)), 0), points.length - 1));
  };
  return (
    <div aria-hidden="true">
      <p className="ws-muted mb-1 min-h-5 truncate text-sm">
        <b className="text-base-content">{current.rating}</b> after {current.title}, {new Date(current.at).toLocaleDateString("en", { dateStyle: "medium" })}
      </p>
      <div className="flex gap-2">
        <svg className="rating-chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" onPointerMove={onMove} onPointerLeave={() => setShown(null)}>
          {lines.map((rating) => (
            <line key={rating} className="rating-grid" x1="0" x2={WIDTH} y1={yOf(rating)} y2={yOf(rating)} />
          ))}
          {shown !== null && <line className="rating-cross" x1={xOf(shown)} x2={xOf(shown)} y1="0" y2={HEIGHT} />}
          <polyline className="rating-line" points={points.map(({ rating }, i) => `${xOf(i)},${yOf(rating)}`).join(" ")} />
          {/* Lines without a length stay round, however wide the chart is */}
          {points.map(({ contestId, rating }, i) => (
            <line key={contestId} className="rating-dot" data-shown={i === shown} x1={xOf(i)} x2={xOf(i)} y1={yOf(rating)} y2={yOf(rating)} />
          ))}
        </svg>
        <div className="ws-muted flex flex-col justify-between text-right text-xs tabular-nums">
          {lines.map((rating) => (
            <span key={rating}>{rating}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Changes({ userId }: { userId: string }) {
  const [page, setPage] = useState(1);
  const { data, isPlaceholderData } = useQuery(ratingChangesQuery(userId, page));
  if (!data) return null;
  return (
    <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              {["Contest", "Rank", "Change", "Rating"].map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.items.map(({ contestId, title, at, rank, before, after }) => (
              <tr key={contestId}>
                <td className="min-w-40">
                  <Link className="hover:underline" to={`/contests/${contestId}?tab=standings`} title={fullTime(at)}>
                    {title}
                  </Link>
                </td>
                <td className="tabular-nums">{rank}</td>
                <td className={`tabular-nums ${toneOfChange(after - before)}`}>{signed(after - before)}</td>
                <td className="tabular-nums">{after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </div>
  );
}

/** How a user did in rated contests. Not shown before the first one. */
function RatingCard({ userId }: { userId: string }) {
  const { data } = useQuery(ratingQuery(userId));
  if (!data) return null;
  const { rating, best, contests, points } = data;
  return (
    <section className="card-box" aria-label="Contest rating">
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3">
        <h2>Contest rating</h2>
        <b className="text-xl">{rating}</b>
        <span className="ws-muted text-sm">
          Best {best}, after {plural(contests, "contest")}
        </span>
      </div>
      {points.length > 1 && <Chart points={points} />}
      <Changes userId={userId} />
    </section>
  );
}

export default RatingCard;
