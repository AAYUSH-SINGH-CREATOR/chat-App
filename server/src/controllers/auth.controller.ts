import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma";
import { signToken } from "../utils/jwt";
import { AuthRequest } from "../middleware/auth.middleware";
import { loginSchema, registerSchema, validate } from "../validation";

const publicUser = { id: true, username: true, email: true, avatarUrl: true } as const;

export const register = async (req: Request, res: Response) => {
  try {
    const { data, error } = validate(registerSchema, req.body);
    if (!data) return res.status(400).json({ error });
    const { username, email, password } = data;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] },
    });
    if (existing) {
      return res.status(409).json({ error: "Username or email already taken" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username, email, passwordHash },
      select: publicUser,
    });

    const general = await prisma.room.upsert({
      where: { name: "general" },
      update: {},
      create: { name: "general" },
    });
    await prisma.roomMember.create({
      data: { userId: user.id, roomId: general.id },
    });

    res.status(201).json({ user, token: signToken(user.id) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { data, error } = validate(loginSchema, req.body);
    if (!data) return res.status(400).json({ error });

    const user = await prisma.user.findUnique({ where: { email: data.email } });
    const valid = user && (await bcrypt.compare(data.password, user.passwordHash));
    if (!user || !valid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatarUrl,
      },
      token: signToken(user.id),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
};

export const me = async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: publicUser,
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
};

export const updateAvatar = async (req: AuthRequest, res: Response) => {
  if (!req.file) return res.status(400).json({ error: "No image uploaded" });

  const user = await prisma.user.update({
    where: { id: req.userId },
    data: { avatarUrl: `/uploads/${req.file.filename}` },
    select: publicUser,
  });
  res.json({ user });
};