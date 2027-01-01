"use client";

import { io, type Socket } from "socket.io-client";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ??
  "http://localhost:4000/api/v1";

function getSocketOrigin(): string {
  try {
    return new URL(API_BASE_URL).origin;
  } catch {
    return "http://localhost:4000";
  }
}

let socketInstance: Socket | null = null;

export function getNotificationsSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(`${getSocketOrigin()}/notifications`, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      auth: { scope: "customer" },
      autoConnect: true,
      reconnectionAttempts: 8,
    });
  } else if (!socketInstance.connected) {
    socketInstance.connect();
  }
  return socketInstance;
}
