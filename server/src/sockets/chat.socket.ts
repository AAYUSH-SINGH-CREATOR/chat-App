import { Server } from "socket.io";
import { saveMessage } from "../services/message.service";

interface IncomingMessage {
  text: string;
  username: string;
}

export const registerChatHandlers = (io: Server) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("send_message", async (data: IncomingMessage) => {
        try {
        const  saved = await saveMessage({
          text: data.text,
          username: data.username,
        });
            io.emit("receive_message", saved);
      } catch (err) {
        console.error("Failed to save message:", err);
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });
};