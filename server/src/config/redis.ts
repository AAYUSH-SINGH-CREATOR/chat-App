import { createClient } from "redis";
import { env } from "./env";
import { logger } from "./logger";

export const redis = env.REDIS_URL ? createClient({ url: env.REDIS_URL }) : null;

if (redis) {
  redis.on("error", (err) => logger.error({ err }, "Redis error"));
  await redis.connect();
}