import http from "http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import app from "./app";
import { env, CLIENT_ORIGINS } from "./config/env";
import { logger } from "./config/logger";
import { prisma } from "./config/prisma";
import { redis } from "./config/redis";
import { registerChatHandlers } from "./sockets/chat.socket";
import { startCleanupJobs } from "./jobs/cleanup";

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: CLIENT_ORIGINS },
  maxHttpBufferSize: 1e5, 
});

const subClient = redis ? redis.duplicate() : null;
if (redis && subClient) {
  await subClient.connect();
  io.adapter(createAdapter(redis, subClient));
  logger.info("Socket.IO is using the Redis adapter");
} else {
  logger.warn("REDIS_URL not set: running in single-server mode");
}

app.set("io", io);
registerChatHandlers(io);
const stopJobs = startCleanupJobs();

server.listen(env.PORT, () => {
  logger.info(`Listening on port ${env.PORT}`);
});

let closing = false;
const shutdown = async (signal: string) => {
  if (closing) return;
  closing = true;
  logger.info(`${signal} received, shutting down`);

  const force = setTimeout(() => process.exit(1), 10_000); 
  force.unref();

  stopJobs();
  await new Promise<void>((resolve) => io.close(() => resolve())); 
  await Promise.allSettled([redis?.quit(), subClient?.quit()]);
  process.exit(0);
};

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));