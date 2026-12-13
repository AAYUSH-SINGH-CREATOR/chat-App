import { io, type Socket } from "socket.io-client";
import { API_URL } from "./api";

export const socket: Socket = io(API_URL, {
  autoConnect: false,
});

export function connectSocket(token: string) {
  socket.auth = { token };
  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
}

export function disconnectSocket() {
  socket.auth = {};
  if (socket.connected) {
    socket.disconnect();
  }
}
