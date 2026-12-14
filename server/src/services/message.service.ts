import fs from "fs/promises";
import path from "path";
import { prisma } from "../config/prisma";
import { UPLOAD_DIR } from "../config/upload";

const messageInclude = {
  user: { select: { id: true, username: true, avatarUrl: true } },
  reactions: { select: { emoji: true, userId: true } },
} as const;

interface FileInfo {
  url: string;
  name: string;
  type: string;
  size: number;
}

export const saveMessage = (data: {
  text: string;
  userId: number;
  roomId: number;
  file?: FileInfo;
}) =>
  prisma.message.create({
    data: {
      text: data.text,
      userId: data.userId,
      roomId: data.roomId,
      fileUrl: data.file?.url,
      fileName: data.file?.name,
      fileType: data.file?.type,
      fileSize: data.file?.size,
    },
    include: messageInclude,
  });

export const getMessages = async (
  roomId: number,
  opts: { before?: number; limit?: number } = {}
) => {
  const limit = Math.min(opts.limit ?? 30, 100);
  const rows = await prisma.message.findMany({
    where: { roomId, ...(opts.before ? { id: { lt: opts.before } } : {}) },
    orderBy: { id: "desc" },
    take: limit + 1,
    include: messageInclude,
  });
  const hasMore = rows.length > limit;
  return { messages: rows.slice(0, limit).reverse(), hasMore };
};

export const searchMessages = (roomId: number, q: string) =>
  prisma.message.findMany({
    where: { roomId, deletedAt: null, text: { contains: q, mode: "insensitive" } },
    orderBy: { id: "desc" },
    take: 30,
    include: messageInclude,
  });

export const editMessage = async (id: number, userId: number, text: string) => {
  const msg = await prisma.message.findUnique({ where: { id } });
  if (!msg || msg.userId !== userId || msg.deletedAt) return null;
  return prisma.message.update({
    where: { id },
    data: { text, editedAt: new Date() },
    include: messageInclude,
  });
};

export const deleteMessage = async (id: number, userId: number) => {
  const msg = await prisma.message.findUnique({ where: { id } });
  if (!msg || msg.userId !== userId || msg.deletedAt) return null;

  await prisma.reaction.deleteMany({ where: { messageId: id } });
  const updated = await prisma.message.update({
    where: { id },
    data: {
      text: "",
      deletedAt: new Date(),
      fileUrl: null,
      fileName: null,
      fileType: null,
      fileSize: null,
    },
    include: messageInclude,
  });

  if (msg.fileUrl) {
    fs.unlink(path.join(UPLOAD_DIR, path.basename(msg.fileUrl))).catch(() => {});
  }
  return updated;
};

export const toggleReaction = async (
  messageId: number,
  userId: number,
  emoji: string
) => {
  const msg = await prisma.message.findUnique({
    where: { id: messageId },
    select: { roomId: true, deletedAt: true },
  });
  if (!msg || msg.deletedAt || !(await isMember(userId, msg.roomId))) return null;

  const key = { userId_messageId_emoji: { userId, messageId, emoji } };
  const existing = await prisma.reaction.findUnique({ where: key });
  if (existing) await prisma.reaction.delete({ where: key });
  else await prisma.reaction.create({ data: { userId, messageId, emoji } });

  return prisma.message.findUnique({
    where: { id: messageId },
    include: messageInclude,
  });
};

export const isMember = async (userId: number, roomId: number) => {
  const m = await prisma.roomMember.findUnique({
    where: { userId_roomId: { userId, roomId } },
    select: { id: true },
  });
  return !!m;
};

export const markRead = (userId: number, roomId: number) =>
  prisma.roomMember.updateMany({
    where: { userId, roomId },
    data: { lastReadAt: new Date() },
  });