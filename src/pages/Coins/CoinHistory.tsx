import { useQuery } from "@tanstack/react-query";
import { describeCoins } from "codedex-shared/contracts";

import { coinEntriesQuery } from "../../api/coins";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import { fullTime, signed, timeAgo, toneOfChange } from "../../utils/format";

/** What the user earned and spent, newest first. */
function CoinHistory({ userId, page }: { userId: string; page: number }) {
  const { data, error, refetch, isPlaceholderData } = useQuery(coinEntriesQuery(userId, page));
  return (
    <section aria-label="History">
      <h2 className="mb-3">History</h2>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading rows={3} />
      ) : data.items.length === 0 ? (
        <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "Nothing yet."} />
      ) : (
        <ul className={`row-list ${isPlaceholderData ? "opacity-50" : ""}`} aria-busy={isPlaceholderData}>
          {data.items.map(({ id, amount, reason, at }) => (
            <li key={id} className="flex items-center gap-4 px-4 py-3">
              <span className="min-w-0 flex-1">{describeCoins(reason)}</span>
              <time className="ws-muted text-sm" dateTime={at} title={fullTime(at)}>
                {timeAgo(at)}
              </time>
              <b className={`w-16 text-right tabular-nums ${toneOfChange(amount)}`}>{signed(amount)}</b>
            </li>
          ))}
        </ul>
      )}
      {data && <Pagination page={page} totalPages={data.pagination.totalPages} />}
    </section>
  );
}

export default CoinHistory;
