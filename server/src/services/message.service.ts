import { prisma } from "../config/prisma";

const withUser = { user: { select: { id: true, username: true } } } as const;


export const saveMessage = (data: { text: string; userId: number; roomId: number; }) => {
 return prisma.message.create({ data, include: withUser });
};

export const getRecentMessages = async (roomId: number, limit = 50) => {
  const messages = await prisma.message.findMany({
    where: { roomId },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: withUser,
  });
  return messages.reverse(); 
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