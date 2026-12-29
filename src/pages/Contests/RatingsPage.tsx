import { useQuery } from "@tanstack/react-query";
import { START_RATING } from "codedex-shared/contracts";
import { Link } from "react-router";

import { ratingsQuery } from "../../api/contests";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";

/** Everyone who took part in a rated contest. */
function RatingsPage() {
  useTitle("Ratings");
  const user = useUser();
  const { page } = useFilters();
  const { data, error, isPlaceholderData, refetch } = useQuery(ratingsQuery(page));
  return (
    <main className="page">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/contests">
        <Icon name="back" />
        Contests
      </Link>
      <h1>Ratings</h1>
      <p className="ws-muted mb-5 mt-1 text-sm">Everyone starts with {START_RATING}. After a rated contest, it goes up for those who did better than expected against the others.</p>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading />
        )
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.items.length === 0 ? (
            <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "Nobody has a rating yet."} />
          ) : (
            <div className="table-box">
              <table className="table table-sm standings">
                <thead>
                  <tr>
                    {["Rank", "User", "Rating", "Contests"].map((name) => (
                      <th key={name} scope="col">
                        {name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map(({ rank, userId, username, rating, contests }) => (
                    <tr key={userId} className={userId === user?.id ? "standings-me" : ""}>
                      <td className="tabular-nums">{rank}</td>
                      <td>
                        <Link className="font-medium hover:underline" to={`/u/${encodeURIComponent(username)}`}>
                          {username}
                        </Link>
                      </td>
                      <td className="font-semibold tabular-nums">{rating}</td>
                      <td className="tabular-nums">{contests}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

export default RatingsPage;
