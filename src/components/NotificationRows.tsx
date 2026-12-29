import { useQueryClient } from "@tanstack/react-query";
import { describeNotification, type Notification, topicOf } from "codedex-shared/contracts";
import { Link } from "react-router";

import { forgetContests } from "../api/contests";
import { forgetDiscussions } from "../api/discussions";
import { forgetNotifications, markRead } from "../api/notifications";
import { fullTime, timeAgo } from "../utils/format";

/** Each leads to what it is about, and is read then. */
function NotificationRows({ notifications, onOpen }: { notifications: Notification[]; onOpen?: () => void }) {
  const queryClient = useQueryClient();
  const open = ({ id, isRead, content }: Notification) => {
    onOpen?.();
    // The page could still have what was there before
    if (topicOf(content) === "discussions" || topicOf(content) === "moderation") forgetDiscussions(queryClient);
    else forgetContests(queryClient);
    // If that fails, it stays unread
    if (!isRead) markRead(id).then(() => forgetNotifications(queryClient), () => {});
  };
  return (
    <ul className="row-list">
      {notifications.map((notification) => {
        const { id, content, createdAt, isRead } = notification;
        const { text, path } = describeNotification(content);
        return (
          <li key={id}>
            <Link className="row-link !items-start" to={path} onClick={() => open(notification)}>
              <span className={`notification-dot ${isRead ? "invisible" : ""}`}>{!isRead && <span className="sr-only">New:</span>}</span>
              <span className="min-w-0 flex-1">
                <span className={`line-clamp-3 [overflow-wrap:anywhere] ${isRead ? "" : "font-semibold"}`}>{text}</span>
                <span className="ws-muted text-sm">
                  {content.kind === "contest-soon" && `Starts ${fullTime(content.startsAt)} · `}
                  <time dateTime={createdAt} title={fullTime(createdAt)}>
                    {timeAgo(createdAt)}
                  </time>
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default NotificationRows;
