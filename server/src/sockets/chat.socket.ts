import { Server } from "socket.io";
import { saveMessage } from "../services/message.service";
import { verifyToken } from "../utils/jwt";

// interface IncomingMessage {
//   text: string;
//   username: string;
// }

export const registerChatHandlers = (io: Server) => {
    io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      socket.data.userId = verifyToken(token).userId;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id, "userId:", socket.data.userId);

    socket.on("send_message", async (data: { text: string }) => {
      const text = data?.text?.trim();
      if (!text) return;

      try {
        const saved = await saveMessage({
          text,
          userId: socket.data.userId, // from the token, not from the client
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