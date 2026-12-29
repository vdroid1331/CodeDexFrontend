import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { notificationsQuery, unreadCountQuery } from "../api/notifications";
import { useUser } from "../api/session";
import Icon from "./Icon";
import NotificationRows from "./NotificationRows";
import { Failure, Loading } from "./States";

const MAX_SHOWN = 99;

/** The menu closes when it loses the focus. */
const close = () => (document.activeElement as HTMLElement | null)?.blur();

function Latest() {
  const { data, error, refetch } = useQuery(notificationsQuery(useUser()?.id, { page: 1, limit: 5, unread: false }));
  if (!data) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={2} />;
  if (data.items.length === 0) return <p className="ws-muted p-2">Nothing yet.</p>;
  return <NotificationRows notifications={data.items} onOpen={close} />;
}

/** How many are unread, and the latest ones. Nothing for guests. */
function NotificationBell() {
  const user = useUser();
  const { data: count = 0 } = useQuery(unreadCountQuery(user?.id));
  const [wasOpened, setWasOpened] = useState(false);
  if (!user) return null;
  return (
    <div className="dropdown dropdown-end" onFocus={() => setWasOpened(true)}>
      <button className="ws-icon-button relative" aria-haspopup="true" aria-label={count > 0 ? `Notifications, ${count} unread` : "Notifications"}>
        <Icon name="bell" />
        {count > 0 && <span className="notification-count">{count > MAX_SHOWN ? `${MAX_SHOWN}+` : count}</span>}
      </button>
      <div tabIndex={0} className="dropdown-content z-20 mt-2 w-72 rounded-box bg-base-200 p-2 text-base-content shadow sm:w-96">
        {wasOpened && <Latest />}
        <Link className="btn btn-ghost btn-sm mt-2 w-full" to="/notifications" onClick={close}>
          All notifications
        </Link>
      </div>
    </div>
  );
}

export default NotificationBell;
