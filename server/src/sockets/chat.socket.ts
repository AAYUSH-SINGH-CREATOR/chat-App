import { Server } from "socket.io";
import { prisma } from "../config/prisma";
import { logger } from "../config/logger";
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

const createLimiter = (capacity = 30, refillPerSec = 10) => {
  let tokens = capacity;
  let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(capacity, tokens + ((now - last) / 1000) * refillPerSec);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
};

// Ids of everyone online, across all servers
const onlineUserIds = async (io: Server) => {
  const sockets = await io.fetchSockets();
  return [...new Set(sockets.map((s) => (s.data.user as { id: number }).id))];
};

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

  io.on("connection", (socket) => {
    const { id: userId, username } = socket.data.user as {
      id: number;
      username: string;
    };

    const allow = createLimiter();
    socket.use((_packet, next) =>
      allow() ? next() : next(new Error("rate_limited"))
    );
    socket.on("error", (err) => logger.debug({ err }, "socket event rejected"));

    socket.on("send_message", async (data: unknown) => {
      const parsed = sendMessageSchema.safeParse(data);
      if (!parsed.success) return;
      const { roomId, text } = parsed.data;

      try {
        if (!(await isMember(userId, roomId))) return;
        const saved = await saveMessage({ text, userId, roomId });
        io.to(`room:${roomId}`).emit("receive_message", saved);
      } catch (err) {
        logger.error({ err }, "Failed to save message");
      }
    });

    socket.on("edit_message", async (data: unknown) => {
      const parsed = editMessageSchema.safeParse(data);
      if (!parsed.success) return;

      try {
        const updated = await editMessage(parsed.data.messageId, userId, parsed.data.text);
        if (updated) io.to(`room:${updated.roomId}`).emit("message_updated", updated);
      } catch (err) {
        logger.error({ err }, "Failed to edit message");
      }
    });

    socket.on("delete_message", async (data: unknown) => {
      const parsed = deleteMessageSchema.safeParse(data);
      if (!parsed.success) return;

      try {
        const updated = await deleteMessage(parsed.data.messageId, userId);
        if (updated) io.to(`room:${updated.roomId}`).emit("message_updated", updated);
      } catch (err) {
        logger.error({ err }, "Failed to delete message");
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
        logger.error({ err }, "Failed to toggle reaction");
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
        logger.error({ err }, "Failed to mark read");
      }
    });

    socket.on("disconnect", async () => {
      try {
        const remaining = await io.in(`user:${userId}`).fetchSockets();
        if (remaining.length === 0) io.emit("presence", { userId, online: false });
      } catch (err) {
        logger.error({ err }, "Presence check failed");
      }
    });

    (async () => {
      try {
        const memberships = await prisma.roomMember.findMany({
          where: { userId },
          select: { roomId: true },
        });
        await socket.join([
          `user:${userId}`,
          ...memberships.map((m) => `room:${m.roomId}`),
        ]);

        io.emit("presence", { userId, online: true });
        socket.emit("online_users", await onlineUserIds(io));
      } catch (err) {
        logger.error({ err }, "Failed to set up socket");
      }
    })();
  });
};