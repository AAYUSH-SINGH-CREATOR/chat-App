import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/env";

const SEVEN_DAYS = 7 * 24 * 60*60; 

export const signToken = (userId: number) =>
  jwt.sign({ userId }, JWT_SECRET, { expiresIn: SEVEN_DAYS });

export const verifyToken = (token: string) => {
  const decoded = jwt.verify(token, JWT_SECRET);
  if (typeof decoded === "string" || typeof decoded.userId !== "number") {
    throw new Error("Invalid token");
  }
  return { userId: decoded.userId as number };
};