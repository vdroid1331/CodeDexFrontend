import { createContext, useContext, useEffect, useState } from "react";
import { io, Socket } from "socket.io-client";

import { SOCKET_SERVICE_URL } from "../api/config";
import { getAccessToken, refresh } from "../api/session";

const RETRY_MS = 5000;

export const SocketContext = createContext<Socket | null>(null);

/** The connection that progress, results and notifications arrive on. Guests have none. */
export default function useSocket() {
  return useContext(SocketContext);
}

/** Only for SocketProvider. */
export function useConnection(userId: string | undefined) {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!userId) return;
    let timer: number | undefined;
    const connection = io(SOCKET_SERVICE_URL, {
      // Asked again for every new connection, because tokens don't last long
      auth: (send) => {
        getAccessToken().then(
          (token) => send({ token }),
          () => send({})
        );
      },
    });
    connection.on("connect_error", () => {
      if (connection.active) return; // tries again by itself
      // The token was refused. Results still arrive without a connection, only later
      timer = window.setTimeout(async () => {
        const token = await refresh().catch(() => undefined);
        if (token !== null) connection.connect();
      }, RETRY_MS);
    });
    setSocket(connection);
    return () => {
      clearTimeout(timer);
      connection.off();
      connection.disconnect();
      setSocket(null);
    };
  }, [userId]);

  return socket;
}
