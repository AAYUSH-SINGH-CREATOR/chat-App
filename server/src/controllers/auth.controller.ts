import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { prisma } from "../config/prisma";
import { JWT_SECRET } from "../config/env";
import { signToken } from "../utils/jwt";
import { sendSms } from "../utils/sms";
import { AuthRequest } from "../middleware/auth.middleware";
import {
  loginSchema,
  registerSchema,
  sendOtpSchema,
  validate,
} from "../validation";

const publicUser = { id: true, username: true, phone: true, avatarUrl: true } as const;

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_GAP_MS = 60 * 1000; 
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5; 

const hashCode = (phone: string, code: string) =>
  createHmac("sha256", JWT_SECRET).update(`${phone}:${code}`).digest("hex");

export const sendOtp = async (req: Request, res: Response) => {
  try {
    const { data, error } = validate(sendOtpSchema, req.body);
    if (!data) return res.status(400).json({ error });
    const { phone } = data;

    if (await prisma.user.findUnique({ where: { phone } })) {
      return res.status(409).json({ error: "This number is already registered" });
    }

    const now = new Date();
    const existing = await prisma.otpCode.findUnique({ where: { phone } });
    let sendCount = 1;
    let windowStart = now;

    if (existing) {
      const sinceLast = now.getTime() - existing.lastSentAt.getTime();
      if (sinceLast < RESEND_GAP_MS) {
        const wait = Math.ceil((RESEND_GAP_MS - sinceLast) / 1000);
        return res
          .status(429)
          .json({ error: `Please wait ${wait}s before requesting another code` });
      }

      const inWindow = now.getTime() - existing.windowStart.getTime() < 60 * 60 * 1000;
      if (inWindow) {
        if (existing.sendCount >= MAX_SENDS_PER_HOUR) {
          return res
            .status(429)
            .json({ error: "Too many codes requested. Try again in an hour." });
        }
        sendCount = existing.sendCount + 1;
        windowStart = existing.windowStart;
      }
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
    const fields = {
      codeHash: hashCode(phone, code),
      expiresAt: new Date(now.getTime() + OTP_TTL_MS),
      attempts: 0,
      lastSentAt: now,
      sendCount,
      windowStart,
    };

    await prisma.otpCode.upsert({
      where: { phone },
      update: fields,
      create: { phone, ...fields },
    });
    console.log(code);
    try {
      await sendSms(phone, `ChatApp code: ${code}`);
    } catch (err) {
      console.error("SMS failed:", err);
      return res.status(502).json({ error: "Could not send the SMS. Try again later." });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
};

export const register = async (req: Request, res: Response) => {
  try {
    const { data, error } = validate(registerSchema, req.body);
    if (!data) return res.status(400).json({ error });
    const { phone, code, username, password } = data;

    const taken = await prisma.user.findFirst({
      where: { OR: [{ phone }, { username }] },
    });
    if (taken) {
      return res.status(409).json({ error: "Username or phone number already registered" });
    }

    const otp = await prisma.otpCode.findUnique({ where: { phone } });
    if (!otp || otp.expiresAt < new Date()) {
      return res.status(400).json({ error: "Code expired. Please request a new one." });
    }
    if (otp.attempts >= MAX_ATTEMPTS) {
      return res
        .status(429)
        .json({ error: "Too many wrong attempts. Please request a new code." });
    }

    const expected = Buffer.from(otp.codeHash, "hex");
    const actual = Buffer.from(hashCode(phone, code), "hex");
    const ok = expected.length === actual.length && timingSafeEqual(expected, actual);

    if (!ok) {
      await prisma.otpCode.update({
        where: { phone },
        data: { attempts: { increment: 1 } },
      });
      return res.status(400).json({ error: "Incorrect code" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Create the user and delete the used code together, or neither
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { username, phone, passwordHash },
        select: publicUser,
      });
      await tx.otpCode.delete({ where: { phone } });
      return created;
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
    if ((err as { code?: string }).code === "P2002") {
      return res.status(409).json({ error: "Username or phone number already registered" });
    }
    console.error(err);
    res.status(500).json({ error: "Something went wrong" });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { data, error } = validate(loginSchema, req.body);
    if (!data) return res.status(400).json({ error });

    const user = await prisma.user.findUnique({ where: { phone: data.phone } });
    const valid = user && (await bcrypt.compare(data.password, user.passwordHash));
    if (!user || !valid) {
      return res.status(401).json({ error: "Invalid phone number or password" });
    }

    res.json({
      user: {
        id: user.id,
        username: user.username,
        phone: user.phone,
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