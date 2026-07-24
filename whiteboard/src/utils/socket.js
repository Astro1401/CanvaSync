import { io } from "socket.io-client";

import { SOCKET_URL, TOKEN_KEY } from "./api";

export const createCanvasSocket = () => {
  const token = localStorage.getItem(TOKEN_KEY);

  if (!token) return null;

  return io(SOCKET_URL, {
    auth: {
      token,
    },
    transports: ["websocket", "polling"],
  });
};
