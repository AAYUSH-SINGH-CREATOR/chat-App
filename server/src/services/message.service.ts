import { prisma } from "../config/prisma";

export const saveMessage = (data: { text: string; username: string }) => {
  return prisma.message.create({ data });
};

export const getRecentMessages = async (limit = 50) => {
  const messages = await prisma.message.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return messages.reverse(); // oldest first for display
};