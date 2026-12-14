import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";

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

export const fileUpload = makeUpload(Object.keys(EXT), 5);
export const avatarUpload = makeUpload(["image/jpeg", "image/png", "image/webp"], 2);