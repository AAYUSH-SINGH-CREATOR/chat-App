import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import type { Request, Response, NextFunction } from "express";
import { open, unlink } from "fs/promises";
import { fileTypeFromFile } from "file-type";

export const UPLOAD_DIR = path.resolve("uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
};

const makeUpload = (allowed: string[], maxMB: number) =>
  multer({
    storage: multer.diskStorage({
      destination: UPLOAD_DIR,
      filename: (_req, file, cb) => cb(null, randomUUID() + EXT[file.mimetype]),
    }),
    limits: { fileSize: maxMB * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (allowed.includes(file.mimetype)) return cb(null, true);
      cb(Object.assign(new Error("File type not allowed"), { status: 400 }));
    },
  });

const looksLikeText = async (filePath: string) => {
  const handle = await open(filePath, "r");
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(8192), 0, 8192, 0);
    return !buffer.subarray(0, bytesRead).includes(0);
  } finally {
    await handle.close();
  }
};

export const verifyFileContent = async (req: Request, res: Response, next: NextFunction) => {
  const file = req.file;
  if (!file) return next();

  try {
    const ok =
      file.mimetype === "text/plain"
        ? await looksLikeText(file.path)
        : (await fileTypeFromFile(file.path))?.mime === file.mimetype;
    if (ok) return next();
  } catch {
  }

  await unlink(file.path).catch(() => {});
  res.status(400).json({ error: "File content does not match its type" });
};

export const fileUpload = makeUpload(Object.keys(EXT), 5);
export const avatarUpload = makeUpload(["image/jpeg", "image/png", "image/webp"], 2);