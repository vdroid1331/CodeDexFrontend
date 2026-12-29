import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";

import { forgetNotifications, markAllRead, notificationsQuery, unreadCountQuery } from "../../api/notifications";
import { useUser } from "../../api/session";
import NotificationRows from "../../components/NotificationRows";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { FormError } from "./parts";

const FILTERS = [
  { value: "", name: "All" },
  { value: "unread", name: "Unread" },
];

function NotificationsPage() {
  useTitle("Notifications");
  const { page, get, set } = useFilters();
  const show = get("show") === "unread" ? "unread" : "";
  const userId = useUser()?.id;
  const { data, error, isPlaceholderData, refetch } = useQuery(notificationsQuery(userId, { page, limit: 20, unread: show === "unread" }));
  const { data: unread = 0 } = useQuery(unreadCountQuery(userId));
  const queryClient = useQueryClient();
  const action = useAction();
  const readAll = () =>
    action.run(async () => {
      await markAllRead();
      await forgetNotifications(queryClient);
    });
  return (
    <main className="page">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto">Notifications</h1>
        <div className="join" role="group" aria-label="Show">
          {FILTERS.map(({ value, name }) => (
            <button key={name} className={`btn join-item btn-sm ${value === show ? "btn-active" : ""}`} aria-pressed={value === show} onClick={() => set({ show: value })}>
              {name}
            </button>
          ))}
        </div>
        <button className="btn btn-sm" disabled={unread === 0 || action.isBusy} onClick={readAll}>
          Mark all as read
        </button>
        <Link className="btn btn-sm" to="/settings#notifications">
          Settings
        </Link>
      </div>
      <FormError>{action.error}</FormError>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.items.length > 0 ? (
            <NotificationRows notifications={data.items} />
          ) : (
            <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : show ? "You have read everything." : "Nothing yet. Answers to your posts and news about your contests will be here."} />
          )}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

export default NotificationsPage;
