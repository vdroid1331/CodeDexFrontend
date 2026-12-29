import { useQueryClient } from "@tanstack/react-query";
import { type Notification, SOCKET_EVENTS, topicOf } from "codedex-shared/contracts";
import { type ReactNode, useEffect } from "react";

import { forgetContests } from "../api/contests";
import { forgetNotifications } from "../api/notifications";
import { useUser } from "../api/session";
import { SocketContext, useConnection } from "../hooks/useSocket";

/** One connection for all pages. Notifications can arrive on each of them. */
function SocketProvider({ children }: { children: ReactNode }) {
  const socket = useConnection(useUser()?.id);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!socket) return;
    const onNotification = ({ content }: Notification) => {
      forgetNotifications(queryClient);
      const topic = topicOf(content);
      if (topic === "moderation") queryClient.invalidateQueries({ queryKey: ["warnings"] });
      if (topic === "contests" || topic === "ratings") forgetContests(queryClient);
    };
    // Some could have been missed without a connection
    const onConnect = () => forgetNotifications(queryClient);
    socket.on(SOCKET_EVENTS.notification, onNotification);
    socket.on("connect", onConnect);
    return () => {
      socket.off(SOCKET_EVENTS.notification, onNotification);
      socket.off("connect", onConnect);
    };
  }, [socket, queryClient]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

export default SocketProvider;
