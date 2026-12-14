import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma";
import { signToken } from "../utils/jwt";
import { AuthRequest } from "../middleware/auth.middleware";

const publicUser = { id: true, username: true, email: true } as const;

export const register = async (req: Request, res: Response) => {
  try {
    const { username, email, password } = req.body ?? {};

    if (!username?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ error: "All fields are required" });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: "Password must be at least 6 characters" });
    }

    const cleanName = username.trim();
    const cleanEmail = email.trim().toLowerCase();

    const existing = await prisma.user.findFirst({
      where: { OR: [{ username: cleanName }, { email: cleanEmail }] },
    });
    if (existing) {
      return res.status(409).json({ error: "Username or email already taken" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username: cleanName, email: cleanEmail, passwordHash },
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
    const { email, password } = req.body ?? {};

    if (!email?.trim() || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    const valid = user && (await bcrypt.compare(password, user.passwordHash));
    if (!user || !valid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    res.json({
      user: { id: user.id, username: user.username, email: user.email },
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