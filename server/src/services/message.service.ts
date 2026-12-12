import { prisma } from "../config/prisma";

const withUser = { user: { select: { id: true, username: true } } } as const;


export const saveMessage = (data: { text: string; userId: number }) => {
 return prisma.message.create({ data, include: withUser });
};

export const getRecentMessages = async (limit = 50) => {
  const messages = await prisma.message.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: withUser,
  });
  return messages.reverse(); 
};