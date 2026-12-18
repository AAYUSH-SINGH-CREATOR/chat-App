import { Response, NextFunction } from "express";
import { Server } from "socket.io";
import { prisma } from "../config/prisma";
import { AuthRequest } from "../middleware/auth.middleware";
import { isMember, saveMessage, getMessages, searchMessages } from "../services/message.service";
import { validate } from "../validation";

const joinSockets = (req: AuthRequest, roomId: number, userId: number) => {
  const io = req.app.get("io") as Server;
  io.in(`user:${userId}`).socketsJoin(`room:${roomId}`);
};

export const searchUsers = async (req: AuthRequest, res: Response) => {
  const q = String(req.query.q ?? "").trim();
  if (q.length < 2) return res.json([]);

  const users = await prisma.user.findMany({
    where: {
      id: { not: req.userId },
      username: { contains: q, mode: "insensitive" },
    },
    select: { id: true, username: true, avatarUrl: true },
    orderBy: { username: "asc" },
    take: 20,
  });
  res.json(users);
};

export const getMyRooms = async (req: AuthRequest, res: Response) => {
  const me = req.userId!;
  const memberships = await prisma.roomMember.findMany({
    where: { userId: me },
    include: {
      room: {
        include: {
          members: {
            include: {
              user: { select: { id: true, username: true, avatarUrl: true } },
            },
          },
        },
      },
    },
  });

  const rooms = await Promise.all(
    memberships.map(async (m) => {
      const other = m.room.isDirect
        ? m.room.members.find((x) => x.userId !== me)?.user
        : undefined;

      const unread = await prisma.message.count({
        where: {
          roomId: m.roomId,
          createdAt: { gt: m.lastReadAt },
          userId: { not: me },
        },
      });

      return {
        id: m.roomId,
        name: other ? other.username : m.room.name,
        isDirect: m.room.isDirect,
        otherUserId: other?.id ?? null,
        avatarUrl: other?.avatarUrl ?? null,
        unread,
      };
    })
  );

  res.json(rooms);
};

export const openDirect = async (req: AuthRequest, res: Response) => {
  const me = req.userId!;
  const otherId = Number(req.body?.userId);
  if (!otherId || otherId === me) {
    return res.status(400).json({ error: "Invalid user" });
  }

  const other = await prisma.user.findUnique({
    where: { id: otherId },
    select: { id: true, username: true, avatarUrl: true },
  });
  if (!other) return res.status(404).json({ error: "User not found" });

  let room = await prisma.room.findFirst({
    where: {
      isDirect: true,
      AND: [
        { members: { some: { userId: me } } },
        { members: { some: { userId: otherId } } },
      ],
    },
  });

  if (!room) {
    room = await prisma.room.create({
      data: {
        isDirect: true,
        members: { create: [{ userId: me }, { userId: otherId }] },
      },
    });
    joinSockets(req, room.id, me);
    joinSockets(req, room.id, otherId);
    (req.app.get("io") as Server).to(`user:${otherId}`).emit("room_added");
  }

  res.json({
    id: room.id,
    name: other.username,
    isDirect: true,
    otherUserId: other.id,
    avatarUrl: other.avatarUrl,
    unread: 0,
  });
};

export const getRoomMessages = async (req: AuthRequest, res: Response) => {
  const roomId = Number(req.params.id);
  if (!(await isMember(req.userId!, roomId))) {
    return res.status(403).json({ error: "Not a member of this room" });
  }
  const before = Number(req.query.before) || undefined;
  res.json(await getMessages(roomId, { before }));
};

export const searchRoom = async (req: AuthRequest, res: Response) => {
  const roomId = Number(req.params.id);
  if (!(await isMember(req.userId!, roomId))) {
    return res.status(403).json({ error: "Not a member of this room" });
  }
  const q = String(req.query.q ?? "").trim();
  if (q.length < 2) return res.json([]);
  res.json(await searchMessages(roomId, q));
};

export const requireMember = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!(await isMember(req.userId!, Number(req.params.id)))) {
      res.status(403).json({ error: "Not a member of this room" });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
};

export const uploadFile = async (req: AuthRequest, res: Response) => {
  const roomId = Number(req.params.id);
  const file = req.file;
  if (!file) return res.status(400).json({ error: "No file uploaded" });

  const caption = String(req.body?.text ?? "").trim().slice(0, 2000);

  const message = await saveMessage({
    text: caption,
    userId: req.userId!,
    roomId,
    file: {
      url: `/uploads/${file.filename}`,
      name: file.originalname.slice(0, 200),
      type: file.mimetype,
      size: file.size,
    },
  });

  (req.app.get("io") as Server).to(`room:${roomId}`).emit("receive_message", message);
  res.status(201).json({ ok: true });
};
