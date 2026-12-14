import { Server } from "socket.io";
import { prisma } from "../config/prisma";
import {
  deleteMessage,
  editMessage,
  isMember,
  markRead,
  saveMessage,
  toggleReaction,
} from "../services/message.service";
import { verifyToken } from "../utils/jwt";
import {
  deleteMessageSchema,
  editMessageSchema,
  reactionSchema,
  sendMessageSchema,
} from "../validation";

const online = new Map<number, Set<string>>();

export const registerChatHandlers = (io: Server) => {
  io.use(async (socket, next) => {
    try {
      const { userId } = verifyToken(socket.handshake.auth.token);
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, username: true },
      });
      if (!user) throw new Error("No such user");
      socket.data.user = user;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", async (socket) => {
    const { id: userId, username } = socket.data.user as {
      id: number;
      username: string;
    };

    const sockets = online.get(userId) ?? new Set<string>();
    sockets.add(socket.id);
    online.set(userId, sockets);
    if (sockets.size === 1) io.emit("presence", { userId, online: true });
    socket.emit("online_users", [...online.keys()]);

    socket.on("send_message", async (data: unknown) => {
      const parsed = sendMessageSchema.safeParse(data);
      if (!parsed.success) return;
      const { roomId, text } = parsed.data;

      try {
        if (!(await isMember(userId, roomId))) return;
        const saved = await saveMessage({ text, userId, roomId });
        io.to(`room:${roomId}`).emit("receive_message", saved);
      } catch (err) {
        console.error("Failed to save message:", err);
      }
    });

    socket.on("edit_message", async (data: unknown) => {
      const parsed = editMessageSchema.safeParse(data);
      if (!parsed.success) return;

      try {
        const updated = await editMessage(parsed.data.messageId, userId, parsed.data.text);
        if (updated) io.to(`room:${updated.roomId}`).emit("message_updated", updated);
      } catch (err) {
        console.error("Failed to edit message:", err);
      }
    });

    socket.on("delete_message", async (data: unknown) => {
      const parsed = deleteMessageSchema.safeParse(data);
      if (!parsed.success) return;

      try {
        const updated = await deleteMessage(parsed.data.messageId, userId);
        if (updated) io.to(`room:${updated.roomId}`).emit("message_updated", updated);
      } catch (err) {
        console.error("Failed to delete message:", err);
      }
    });

    socket.on("toggle_reaction", async (data: unknown) => {
      const parsed = reactionSchema.safeParse(data);
      if (!parsed.success) return;

      try {
        const updated = await toggleReaction(
          parsed.data.messageId,
          userId,
          parsed.data.emoji
        );
        if (updated) io.to(`room:${updated.roomId}`).emit("message_updated", updated);
      } catch (err) {
        console.error("Failed to toggle reaction:", err);
      }
    });

    socket.on("typing", (data: { roomId: number; isTyping: boolean }) => {
      const roomId = Number(data?.roomId);
      const room = `room:${roomId}`;
      if (!socket.rooms.has(room)) return;
      socket.to(room).emit("typing", {
        roomId,
        userId,
        username,
        isTyping: !!data.isTyping,
      });
    });

    socket.on("mark_read", async (data: { roomId: number }) => {
      try {
        await markRead(userId, Number(data?.roomId));
      } catch (err) {
        console.error("Failed to mark read:", err);
      }
    });

    socket.on("disconnect", () => {
      const set = online.get(userId);
      set?.delete(socket.id);
      if (set && set.size === 0) {
        online.delete(userId);
        io.emit("presence", { userId, online: false });
      }
    });

    try {
      const memberships = await prisma.roomMember.findMany({
        where: { userId },
        select: { roomId: true },
      });
      socket.join([`user:${userId}`, ...memberships.map((m) => `room:${m.roomId}`)]);
    } catch (err) {
      console.error("Failed to join rooms:", err);
    }
  });
};