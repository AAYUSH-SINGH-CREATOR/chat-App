import { prisma } from "../config/prisma";

const withUser = { user: { select: { id: true, username: true } } } as const;

export const saveMessage = (data: {
  text: string;
  userId: number;
  roomId: number;
}) => prisma.message.create({ data, include: withUser });

export const getMessages = async (
  roomId: number,
  opts: { before?: number; limit?: number } = {}
) => {
  const limit = Math.min(opts.limit ?? 30, 100);
  const rows = await prisma.message.findMany({
    where: { roomId, ...(opts.before ? { id: { lt: opts.before } } : {}) },
    orderBy: { id: "desc" },
    take: limit + 1, 
    include: withUser,
  });
  const hasMore = rows.length > limit;
  return { messages: rows.slice(0, limit).reverse(), hasMore };
};

export const searchMessages = (roomId: number, q: string) =>
  prisma.message.findMany({
    where: {
      roomId,
      deletedAt: null,
      text: { contains: q, mode: "insensitive" },
    },
    orderBy: { id: "desc" },
    take: 30,
    include: withUser,
  });

export const editMessage = async (id: number, userId: number, text: string) => {
  const msg = await prisma.message.findUnique({ where: { id } });
  if (!msg || msg.userId !== userId || msg.deletedAt) return null;
  return prisma.message.update({
    where: { id },
    data: { text, editedAt: new Date() },
    include: withUser,
  });
};

export const deleteMessage = async (id: number, userId: number) => {
  const msg = await prisma.message.findUnique({ where: { id } });
  if (!msg || msg.userId !== userId || msg.deletedAt) return null;
  return prisma.message.update({
    where: { id },
    data: { text: "", deletedAt: new Date() },
    include: withUser,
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