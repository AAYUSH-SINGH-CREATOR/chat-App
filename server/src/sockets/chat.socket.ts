import { Server } from "socket.io";

interface IncomingMessage {
  text: string;
  username: string;
}

export const registerChatHandlers = (io: Server) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("send_message", (data: IncomingMessage) => {
      io.emit("receive_message", {
        ...data,
        time: new Date().toISOString(),
      });
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });
};