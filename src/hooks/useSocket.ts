import { SOCKET_EVENTS } from "codedex-shared/contracts";
import { useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";

import { SOCKET_SERVICE_URL } from "../api/config";
import getGuestUserId from "../api/guestUser";

/** The connection that progress and results arrive on. */
export default function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    const connection = io(SOCKET_SERVICE_URL);
    // Also runs after a reconnect, when the socket has a new id
    connection.on("connect", () => connection.emit(SOCKET_EVENTS.setUserId, getGuestUserId()));
    setSocket(connection);
    return () => {
      connection.disconnect();
    };
  }, []);

  return socket;
}
