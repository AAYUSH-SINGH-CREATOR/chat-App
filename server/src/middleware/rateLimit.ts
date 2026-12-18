import { rateLimit } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redis } from "../config/redis";

const make = (name: string, windowMs: number, limit: number, error: string) => {
  const client = redis;
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error },
    store: client
      ? new RedisStore({
          prefix: `rl:${name}:`,
          sendCommand: (...args: string[]) => client.sendCommand(args),
        })
      : undefined,
  });
};

export const apiLimiter = make("api", 60 * 1000, 300, "Too many requests. Slow down.");
export const authLimiter = make("auth", 15 * 60 * 1000, 30, "Too many attempts. Try again later.");
export const otpLimiter = make("otp", 60 * 60 * 1000, 10, "Too many requests. Try again later.");